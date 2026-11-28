import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Atom,
  Cog,
  Dna,
  Maximize2,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import rawData from './data/technologies.json';
import {
  AREA_META,
  KIND_META,
  type TechArea,
  type TechDataset,
  type TechKind,
  type Technology,
} from './types/tech';
import {
  buildTechGraph,
  getRelatedTechIds,
  NODE_HEIGHT,
  NODE_WIDTH,
} from './utils/layout';
import {
  CategoryHeaderNode,
  TechNode,
  TierHeaderNode,
} from './components/TechNode';
import { DetailPanel } from './components/DetailPanel';
import { CornerTechsDock } from './components/CornerTechsDock';

const DATASET = rawData as TechDataset;
const STORAGE_KEY = 'stellaris-tech-tree-researched-v1';

const NODE_TYPES = {
  tech: TechNode,
  tierHeader: TierHeaderNode,
  categoryHeader: CategoryHeaderNode,
};

const AREA_ICONS: Record<TechArea, typeof Atom> = {
  physics: Atom,
  society: Dna,
  engineering: Cog,
};

function loadResearched(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed);
  } catch {
    // ignore storage errors
  }
  return new Set();
}

function TechTreeWorkspace() {
  const { setCenter, fitView } = useReactFlow();

  const [area, setArea] = useState<TechArea>('physics');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<TechKind | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showMiniMap, setShowMiniMap] = useState(false);
  const [researchedIds, setResearchedIds] = useState<Set<string>>(() =>
    loadResearched()
  );

  const pendingFocusIdRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...researchedIds]));
    } catch {
      // ignore storage errors
    }
  }, [researchedIds]);

  const techById = useMemo(() => {
    const map = new Map<string, Technology>();
    for (const t of DATASET.technologies) map.set(t.id, t);
    return map;
  }, []);

  const areaCounts = useMemo(() => {
    const counts: Record<TechArea, number> = {
      physics: 0,
      society: 0,
      engineering: 0,
    };
    for (const t of DATASET.technologies) counts[t.area]++;
    return counts;
  }, []);

  const areaTechs = useMemo(
    () => DATASET.technologies.filter((t) => t.area === area),
    [area]
  );

  const categories = useMemo(() => {
    const list: string[] = [];
    for (const t of areaTechs) {
      if (!list.includes(t.category)) list.push(t.category);
    }
    return list;
  }, [areaTechs]);

  const normalizedSearch = search.trim().toLowerCase();

  // Matches in other areas when searching so the user can jump easily
  const otherAreaMatches = useMemo(() => {
    if (!normalizedSearch) return [] as Array<{ area: TechArea; count: number }>;
    const counts: Record<TechArea, number> = {
      physics: 0,
      society: 0,
      engineering: 0,
    };
    for (const t of DATASET.technologies) {
      if (t.area === area) continue;
      if (
        t.name.toLowerCase().includes(normalizedSearch) ||
        t.effects.some((e) => e.toLowerCase().includes(normalizedSearch))
      ) {
        counts[t.area]++;
      }
    }
    return (['physics', 'society', 'engineering'] as TechArea[])
      .filter((a) => a !== area && counts[a] > 0)
      .map((a) => ({ area: a, count: counts[a] }));
  }, [area, normalizedSearch]);

  const filteredAreaTechs = useMemo(() => {
    return areaTechs.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) {
        return false;
      }
      if (kindFilter !== 'all' && t.kind !== kindFilter) {
        return false;
      }
      if (normalizedSearch) {
        const hay = `${t.name} ${t.category} ${t.subcategory} ${t.effects.join(' ')}`.toLowerCase();
        if (!hay.includes(normalizedSearch)) return false;
      }
      return true;
    });
  }, [areaTechs, categoryFilter, kindFilter, normalizedSearch]);

  const treeTechs = useMemo(
    () => filteredAreaTechs.filter((t) => t.placement === 'tree'),
    [filteredAreaTechs]
  );

  const cornerTechs = useMemo(
    () => filteredAreaTechs.filter((t) => t.placement === 'corner'),
    [filteredAreaTechs]
  );

  const { ancestors, descendants } = useMemo(
    () => getRelatedTechIds(selectedId, techById),
    [selectedId, techById]
  );

  const handleToggleResearched = useCallback((id: string) => {
    setResearchedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const { nodes, edges } = useMemo(
    () =>
      buildTechGraph({
        area,
        treeTechs,
        techById,
        selectedId,
        ancestors,
        descendants,
        researchedIds,
        onToggleResearched: handleToggleResearched,
      }),
    [
      area,
      treeTechs,
      techById,
      selectedId,
      ancestors,
      descendants,
      researchedIds,
      handleToggleResearched,
    ]
  );

  const selectedTech = selectedId ? techById.get(selectedId) ?? null : null;

  const focusNode = useCallback(
    (id: string, currentNodes: Node[]) => {
      const target = currentNodes.find((n) => n.id === id);
      if (target) {
        setCenter(
          target.position.x + NODE_WIDTH / 2,
          target.position.y + NODE_HEIGHT / 2,
          { zoom: 0.92, duration: 350 }
        );
      }
    },
    [setCenter]
  );

  // Execute deferred focus after area/filter switch
  useEffect(() => {
    if (!pendingFocusIdRef.current) return;
    const id = pendingFocusIdRef.current;
    const match = nodes.find((n) => n.id === id);
    if (match) {
      pendingFocusIdRef.current = null;
      requestAnimationFrame(() => focusNode(id, nodes));
    }
  }, [nodes, focusNode]);

  // Reset viewport gently when switching area without a pending focus target
  useEffect(() => {
    if (pendingFocusIdRef.current) return;
    const timer = setTimeout(() => {
      fitView({ padding: 0.14, maxZoom: 0.95, duration: 280 });
    }, 30);
    return () => clearTimeout(timer);
  }, [area, categoryFilter, fitView]);

  const handleAreaChange = (nextArea: TechArea) => {
    setArea(nextArea);
    setCategoryFilter('all');
    if (selectedTech && selectedTech.area !== nextArea) {
      setSelectedId(null);
    }
  };

  const handleSelectTech = useCallback(
    (tech: Technology) => {
      setSelectedId(tech.id);
      if (tech.area !== area) {
        setArea(tech.area);
        setCategoryFilter('all');
        setKindFilter('all');
        pendingFocusIdRef.current = tech.id;
      } else {
        if (categoryFilter !== 'all' && tech.category !== categoryFilter) {
          setCategoryFilter('all');
          pendingFocusIdRef.current = tech.id;
        } else if (tech.placement === 'tree') {
          focusNode(tech.id, nodes);
        }
      }
    },
    [area, categoryFilter, focusNode, nodes]
  );

  const areaResearchedCount = useMemo(
    () => areaTechs.filter((t) => researchedIds.has(t.id)).length,
    [areaTechs, researchedIds]
  );

  const areaMeta = AREA_META[area];

  return (
    <div
      className="app-shell"
      style={{ ['--area-accent' as string]: areaMeta.accent }}
    >
      <header className="topbar">
        <div className="topbar__brand">
          <span
            className="topbar__dot"
            style={{ background: areaMeta.accent }}
          />
          <span className="topbar__title">STELLARIS</span>
          <span className="topbar__sub">Tech Tree</span>
        </div>

        <nav className="area-tabs" aria-label="Domaines de recherche">
          {(['physics', 'society', 'engineering'] as TechArea[]).map((a) => {
            const Icon = AREA_ICONS[a];
            const meta = AREA_META[a];
            const active = area === a;
            return (
              <button
                key={a}
                type="button"
                className={`area-tab ${active ? 'area-tab--active' : ''}`}
                style={
                  active
                    ? {
                        color: meta.accent,
                        background: meta.accentSoft,
                        borderColor: meta.border,
                      }
                    : undefined
                }
                onClick={() => handleAreaChange(a)}
              >
                <Icon size={14} />
                <span>{meta.label}</span>
                <span className="area-tab__count">{areaCounts[a]}</span>
              </button>
            );
          })}
        </nav>

        <div className="topbar__controls">
          <div className="search-box">
            <Search size={14} className="search-box__icon" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher une tech ou un effet..."
              className="search-box__input"
            />
            {search && (
              <button
                type="button"
                className="search-box__clear"
                onClick={() => setSearch('')}
                title="Effacer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <select
            className="filter-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filtrer par catégorie"
          >
            <option value="all">Toutes les catégories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as TechKind | 'all')}
            aria-label="Filtrer par type"
          >
            <option value="all">Tous les types</option>
            {(Object.keys(KIND_META) as TechKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_META[k].label}
              </option>
            ))}
          </select>
        </div>

        <div className="topbar__right">
          <span className="progress-pill" title="Technologies marquées comme recherchées">
            {areaResearchedCount}/{areaTechs.length}
          </span>
          {researchedIds.size > 0 && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => setResearchedIds(new Set())}
              title="Réinitialiser les techs recherchées"
            >
              <RotateCcw size={14} />
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowMiniMap((v) => !v)}
            title="Afficher / masquer la minimap"
          >
            <Maximize2 size={14} />
          </button>
        </div>
      </header>

      {otherAreaMatches.length > 0 && (
        <div className="cross-search-bar">
          <span>Résultats dans d’autres domaines :</span>
          {otherAreaMatches.map(({ area: otherArea, count }) => (
            <button
              key={otherArea}
              type="button"
              className="cross-search-pill"
              style={{
                color: AREA_META[otherArea].accent,
                borderColor: AREA_META[otherArea].border,
              }}
              onClick={() => handleAreaChange(otherArea)}
            >
              {AREA_META[otherArea].label} ({count})
            </button>
          ))}
        </div>
      )}

      <div className="workspace">
        <div className="canvas-wrap">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            minZoom={0.18}
            maxZoom={1.6}
            fitView
            fitViewOptions={{ padding: 0.14, maxZoom: 0.95 }}
            onNodeClick={(_, node) => {
              if (node.type === 'tech') {
                setSelectedId((prev) => (prev === node.id ? null : node.id));
              }
            }}
            onPaneClick={() => setSelectedId(null)}
            proOptions={{ hideAttribution: true }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1}
              color="#1e293b"
            />
            <Controls
              position="bottom-right"
              showInteractive={false}
              className="rf-controls-dark"
            />
            {showMiniMap && (
              <MiniMap
                position="top-right"
                pannable
                zoomable
                nodeColor={(n) =>
                  n.type === 'tech' ? areaMeta.accent : 'transparent'
                }
                maskColor="rgba(9, 13, 22, 0.72)"
                className="rf-minimap-dark"
              />
            )}
          </ReactFlow>

          {treeTechs.length === 0 && (
            <div className="empty-state">
              <p>Aucune technologie dans l’arbre ne correspond à ces filtres.</p>
              <button
                type="button"
                className="empty-state__btn"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('all');
                  setKindFilter('all');
                }}
              >
                Réinitialiser les filtres
              </button>
            </div>
          )}

          <CornerTechsDock
            area={area}
            cornerTechs={cornerTechs}
            selectedId={selectedId}
            researchedIds={researchedIds}
            onSelectTech={handleSelectTech}
          />
        </div>

        <DetailPanel
          tech={selectedTech}
          techById={techById}
          isResearched={selectedTech ? researchedIds.has(selectedTech.id) : false}
          onToggleResearched={handleToggleResearched}
          onSelectTech={handleSelectTech}
          onClose={() => setSelectedId(null)}
        />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ReactFlowProvider>
      <TechTreeWorkspace />
    </ReactFlowProvider>
  );
}
