export type TechArea = 'physics' | 'society' | 'engineering';

export type TechKind =
  | 'starter'
  | 'standard'
  | 'rare'
  | 'dangerous'
  | 'repeatable'
  | 'acquisition';

export type TechPlacement = 'tree' | 'corner';

export interface Technology {
  id: string;
  name: string;
  icon: string | null;
  description: string;
  area: TechArea;
  category: string;
  subcategory: string;
  isEventSection: boolean;
  kind: TechKind;
  tier: number | null;
  cost: number | null;
  costLabel: string;
  effects: string[];
  prerequisites: string[];
  otherPrerequisites: string[];
  drawWeight: string;
  dlc: string[];
  empire: string;
  wikiUrl: string;
  unlocks: string[];
  placement: TechPlacement;
}

export interface TechDataset {
  generatedAt: string;
  source: string;
  technologies: Technology[];
}

export const AREA_META: Record<
  TechArea,
  {
    label: string;
    short: string;
    accent: string;
    accentSoft: string;
    border: string;
    glow: string;
  }
> = {
  physics: {
    label: 'Physics',
    short: 'Phy',
    accent: '#38bdf8',
    accentSoft: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.45)',
    glow: 'rgba(56, 189, 248, 0.28)',
  },
  society: {
    label: 'Society',
    short: 'Soc',
    accent: '#34d399',
    accentSoft: 'rgba(52, 211, 153, 0.14)',
    border: 'rgba(52, 211, 153, 0.45)',
    glow: 'rgba(52, 211, 153, 0.28)',
  },
  engineering: {
    label: 'Engineering',
    short: 'Eng',
    accent: '#fb923c',
    accentSoft: 'rgba(251, 146, 60, 0.14)',
    border: 'rgba(251, 146, 60, 0.45)',
    glow: 'rgba(251, 146, 60, 0.28)',
  },
};

export const KIND_META: Record<
  TechKind,
  {
    label: string;
    color: string;
    bg: string;
  }
> = {
  starter: {
    label: 'Starter',
    color: '#4ade80',
    bg: 'rgba(74, 222, 128, 0.14)',
  },
  standard: {
    label: 'Standard',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.12)',
  },
  rare: {
    label: 'Rare',
    color: '#c084fc',
    bg: 'rgba(192, 132, 252, 0.16)',
  },
  dangerous: {
    label: 'Dangerous',
    color: '#f87171',
    bg: 'rgba(248, 113, 113, 0.16)',
  },
  repeatable: {
    label: 'Repeatable',
    color: '#60a5fa',
    bg: 'rgba(96, 165, 250, 0.16)',
  },
  acquisition: {
    label: 'Event / Special',
    color: '#fbbf24',
    bg: 'rgba(251, 191, 36, 0.16)',
  },
};
