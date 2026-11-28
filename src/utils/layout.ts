import type { Edge, Node } from '@xyflow/react';
import { AREA_META, type TechArea, type Technology } from '../types/tech';

export const NODE_WIDTH = 264;
export const NODE_HEIGHT = 82;
const COL_GAP = 96;
const ROW_GAP = 22;
const COMP_GAP = 16;
const CATEGORY_HEADER_HEIGHT = 40;
const CATEGORY_GAP = 48;
const TIER_HEADER_Y = 0;
const START_Y = 74;

export interface TechNodeData extends Record<string, unknown> {
  tech: Technology;
  isSelected: boolean;
  isHighlighted: boolean;
  isDimmed: boolean;
  isResearched: boolean;
  isAvailable: boolean;
  crossAreaPrereqs: TechArea[];
  onToggleResearched: (id: string) => void;
}

export interface TierHeaderNodeData extends Record<string, unknown> {
  tier: number;
  count: number;
  accent: string;
}

export interface CategoryHeaderNodeData extends Record<string, unknown> {
  category: string;
  count: number;
  accent: string;
  width: number;
}

export function getRelatedTechIds(
  selectedId: string | null,
  techById: Map<string, Technology>
): { ancestors: Set<string>; descendants: Set<string> } {
  const ancestors = new Set<string>();
  const descendants = new Set<string>();
  if (!selectedId) return { ancestors, descendants };

  // Traverse prerequisites (ancestors)
  const upQueue = [selectedId];
  while (upQueue.length > 0) {
    const curr = upQueue.shift()!;
    const tech = techById.get(curr);
    if (!tech) continue;
    for (const preId of tech.prerequisites) {
      if (!ancestors.has(preId)) {
        ancestors.add(preId);
        upQueue.push(preId);
      }
    }
  }

  // Traverse unlocks (descendants)
  const downQueue = [selectedId];
  while (downQueue.length > 0) {
    const curr = downQueue.shift()!;
    const tech = techById.get(curr);
    if (!tech) continue;
    for (const nextId of tech.unlocks) {
      if (!descendants.has(nextId)) {
        descendants.add(nextId);
        downQueue.push(nextId);
      }
    }
  }

  return { ancestors, descendants };
}

export function buildTechGraph(params: {
  area: TechArea;
  treeTechs: Technology[];
  techById: Map<string, Technology>;
  selectedId: string | null;
  ancestors: Set<string>;
  descendants: Set<string>;
  researchedIds: Set<string>;
  onToggleResearched: (id: string) => void;
}): { nodes: Node[]; edges: Edge[] } {
  const {
    area,
    treeTechs,
    techById,
    selectedId,
    ancestors,
    descendants,
    researchedIds,
    onToggleResearched,
  } = params;

  const areaAccent = AREA_META[area].accent;
  const visibleIds = new Set(treeTechs.map((t) => t.id));
  const colStep = NODE_WIDTH + COL_GAP;
  const rowStep = NODE_HEIGHT + ROW_GAP;
  const totalWidth = 6 * NODE_WIDTH + 5 * COL_GAP;

  const nodes: Node[] = [];
  const edges: Edge[] = [];

  // Count per tier for column headers
  const tierCounts = [0, 0, 0, 0, 0, 0];
  for (const t of treeTechs) {
    const tier = Math.max(0, Math.min(5, t.tier ?? 0));
    tierCounts[tier]++;
  }

  // Tier column headers
  for (let tier = 0; tier <= 5; tier++) {
    nodes.push({
      id: `tier-header-${tier}`,
      type: 'tierHeader',
      position: { x: tier * colStep, y: TIER_HEADER_Y },
      draggable: false,
      selectable: false,
      focusable: false,
      data: {
        tier,
        count: tierCounts[tier],
        accent: areaAccent,
      } satisfies TierHeaderNodeData,
    });
  }

  // Group techs by category preserving wiki order
  const categoriesOrder: string[] = [];
  const byCategory = new Map<string, Technology[]>();
  for (const tech of treeTechs) {
    if (!byCategory.has(tech.category)) {
      byCategory.set(tech.category, []);
      categoriesOrder.push(tech.category);
    }
    byCategory.get(tech.category)!.push(tech);
  }

  let currentY = START_Y;

  for (const category of categoriesOrder) {
    const catTechs = byCategory.get(category)!;
    const catIds = new Set(catTechs.map((t) => t.id));

    // Category banner node
    nodes.push({
      id: `cat-header-${category}`,
      type: 'categoryHeader',
      position: { x: 0, y: currentY },
      draggable: false,
      selectable: false,
      focusable: false,
      data: {
        category,
        count: catTechs.length,
        accent: areaAccent,
        width: totalWidth,
      } satisfies CategoryHeaderNodeData,
    });

    currentY += CATEGORY_HEADER_HEIGHT + 14;

    // Build undirected adjacency within this category to cluster connected tech chains
    const adj = new Map<string, Set<string>>();
    for (const t of catTechs) adj.set(t.id, new Set());
    for (const t of catTechs) {
      for (const preId of t.prerequisites) {
        if (catIds.has(preId)) {
          adj.get(t.id)!.add(preId);
          adj.get(preId)!.add(t.id);
        }
      }
    }

    const visited = new Set<string>();
    const components: Technology[][] = [];

    for (const t of catTechs) {
      if (visited.has(t.id)) continue;
      const comp: Technology[] = [];
      const queue = [t.id];
      visited.add(t.id);
      while (queue.length > 0) {
        const id = queue.shift()!;
        const node = techById.get(id);
        if (node) comp.push(node);
        for (const nbr of adj.get(id) || []) {
          if (!visited.has(nbr)) {
            visited.add(nbr);
            queue.push(nbr);
          }
        }
      }
      components.push(comp);
    }

    // Separate multi-node chains from standalone nodes for a clean visual hierarchy
    const multiChains = components
      .filter((c) => c.length > 1)
      .sort((a, b) => {
        const minTierA = Math.min(...a.map((t) => t.tier ?? 0));
        const minTierB = Math.min(...b.map((t) => t.tier ?? 0));
        if (b.length !== a.length) return b.length - a.length;
        if (minTierA !== minTierB) return minTierA - minTierB;
        return a[0].name.localeCompare(b[0].name);
      });

    const singletons = components
      .filter((c) => c.length === 1)
      .map((c) => c[0])
      .sort((a, b) => {
        const ta = a.tier ?? 0;
        const tb = b.tier ?? 0;
        if (ta !== tb) return ta - tb;
        return a.name.localeCompare(b.name);
      });

    // Place each multi-node chain compactly across tier columns
    for (const comp of multiChains) {
      const compIds = new Set(comp.map((t) => t.id));
      const rowById = new Map<string, number>();
      const occupiedPerTier = new Map<number, Set<number>>();

      const byTier = new Map<number, Technology[]>();
      for (const t of comp) {
        const tier = Math.max(0, Math.min(5, t.tier ?? 0));
        if (!byTier.has(tier)) byTier.set(tier, []);
        byTier.get(tier)!.push(t);
      }

      let maxRowUsed = 0;

      for (let tier = 0; tier <= 5; tier++) {
        const tierList = byTier.get(tier);
        if (!tierList || tierList.length === 0) continue;

        // Sort by average parent row to minimize edge crossings
        tierList.sort((a, b) => {
          const avgRow = (tech: Technology) => {
            const parentRows = tech.prerequisites
              .filter((p) => compIds.has(p) && rowById.has(p))
              .map((p) => rowById.get(p)!);
            if (parentRows.length === 0) return Number.MAX_SAFE_INTEGER;
            return parentRows.reduce((acc, r) => acc + r, 0) / parentRows.length;
          };
          const ra = avgRow(a);
          const rb = avgRow(b);
          if (ra !== rb) return ra - rb;
          return a.name.localeCompare(b.name);
        });

        const occ = new Set<number>();
        occupiedPerTier.set(tier, occ);

        for (const tech of tierList) {
          const parentRows = tech.prerequisites
            .filter((p) => compIds.has(p) && rowById.has(p))
            .map((p) => rowById.get(p)!);
          let desiredRow =
            parentRows.length > 0
              ? Math.round(
                  parentRows.reduce((acc, r) => acc + r, 0) / parentRows.length
                )
              : 0;

          while (occ.has(desiredRow)) {
            desiredRow++;
          }
          occ.add(desiredRow);
          rowById.set(tech.id, desiredRow);
          if (desiredRow > maxRowUsed) maxRowUsed = desiredRow;
        }
      }

      for (const tech of comp) {
        const tier = Math.max(0, Math.min(5, tech.tier ?? 0));
        const row = rowById.get(tech.id) ?? 0;
        nodes.push(
          createTechNode({
            tech,
            x: tier * colStep,
            y: currentY + row * rowStep,
            selectedId,
            ancestors,
            descendants,
            researchedIds,
            techById,
            onToggleResearched,
          })
        );
      }

      currentY += (maxRowUsed + 1) * rowStep + COMP_GAP;
    }

    // Pack standalone (singleton) technologies tightly into columns by tier
    if (singletons.length > 0) {
      const nextRowForTier = [0, 0, 0, 0, 0, 0];
      let maxSingletonRow = 0;

      for (const tech of singletons) {
        const tier = Math.max(0, Math.min(5, tech.tier ?? 0));
        const row = nextRowForTier[tier]++;
        if (row > maxSingletonRow) maxSingletonRow = row;

        nodes.push(
          createTechNode({
            tech,
            x: tier * colStep,
            y: currentY + row * rowStep,
            selectedId,
            ancestors,
            descendants,
            researchedIds,
            techById,
            onToggleResearched,
          })
        );
      }

      currentY += (maxSingletonRow + 1) * rowStep + COMP_GAP;
    }

    currentY += CATEGORY_GAP;
  }

  // Create edges for intra-area visible prerequisite links
  for (const tech of treeTechs) {
    for (const preId of tech.prerequisites) {
      if (!visibleIds.has(preId)) continue;

      const isEdgeHighlighted =
        selectedId !== null &&
        ((tech.id === selectedId && ancestors.has(preId)) ||
          (preId === selectedId && descendants.has(tech.id)) ||
          (ancestors.has(tech.id) && ancestors.has(preId)) ||
          (descendants.has(tech.id) && descendants.has(preId)));

      const isEdgeDimmed = selectedId !== null && !isEdgeHighlighted;
      const isBothResearched =
        researchedIds.has(preId) && researchedIds.has(tech.id);

      edges.push({
        id: `${preId}->${tech.id}`,
        source: preId,
        target: tech.id,
        type: 'smoothstep',
        animated: isEdgeHighlighted,
        zIndex: isEdgeHighlighted ? 20 : 1,
        style: {
          stroke: isEdgeHighlighted
            ? areaAccent
            : isBothResearched
              ? '#4ade80'
              : '#334155',
          strokeWidth: isEdgeHighlighted ? 2.4 : 1.35,
          opacity: isEdgeDimmed ? 0.14 : isEdgeHighlighted ? 1 : 0.72,
        },
      });
    }
  }

  return { nodes, edges };
}

function createTechNode(params: {
  tech: Technology;
  x: number;
  y: number;
  selectedId: string | null;
  ancestors: Set<string>;
  descendants: Set<string>;
  researchedIds: Set<string>;
  techById: Map<string, Technology>;
  onToggleResearched: (id: string) => void;
}): Node {
  const {
    tech,
    x,
    y,
    selectedId,
    ancestors,
    descendants,
    researchedIds,
    techById,
    onToggleResearched,
  } = params;

  const isSelected = selectedId === tech.id;
  const isHighlighted =
    isSelected || ancestors.has(tech.id) || descendants.has(tech.id);
  const isDimmed = selectedId !== null && !isHighlighted;
  const isResearched = researchedIds.has(tech.id);

  // Available if all tech prerequisites are researched (and tech itself isn't yet)
  const isAvailable =
    !isResearched &&
    tech.prerequisites.length > 0 &&
    tech.prerequisites.every((p) => researchedIds.has(p));

  const crossAreaSet = new Set<TechArea>();
  for (const preId of tech.prerequisites) {
    const pre = techById.get(preId);
    if (pre && pre.area !== tech.area) {
      crossAreaSet.add(pre.area);
    }
  }

  return {
    id: tech.id,
    type: 'tech',
    position: { x, y },
    draggable: false,
    data: {
      tech,
      isSelected,
      isHighlighted,
      isDimmed,
      isResearched,
      isAvailable,
      crossAreaPrereqs: [...crossAreaSet],
      onToggleResearched,
    } satisfies TechNodeData,
  };
}
