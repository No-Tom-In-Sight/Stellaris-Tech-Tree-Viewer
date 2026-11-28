import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Check } from 'lucide-react';
import { AREA_META, KIND_META } from '../types/tech';
import {
  NODE_HEIGHT,
  NODE_WIDTH,
  type CategoryHeaderNodeData,
  type TechNodeData,
  type TierHeaderNodeData,
} from '../utils/layout';

export const TechNode = memo(function TechNode({ data }: NodeProps) {
  const {
    tech,
    isSelected,
    isHighlighted,
    isDimmed,
    isResearched,
    isAvailable,
    crossAreaPrereqs,
    onToggleResearched,
  } = data as TechNodeData;

  const areaMeta = AREA_META[tech.area];
  const kindMeta = KIND_META[tech.kind];

  const leftStripColor =
    tech.kind === 'standard' ? areaMeta.accent : kindMeta.color;

  return (
    <div
      className={[
        'tech-card',
        isSelected ? 'tech-card--selected' : '',
        isHighlighted && !isSelected ? 'tech-card--related' : '',
        isDimmed ? 'tech-card--dimmed' : '',
        isResearched ? 'tech-card--researched' : '',
        isAvailable ? 'tech-card--available' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        width: NODE_WIDTH,
        minHeight: NODE_HEIGHT,
        ['--area-accent' as string]: areaMeta.accent,
        ['--area-glow' as string]: areaMeta.glow,
        ['--strip-color' as string]: leftStripColor,
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onToggleResearched(tech.id);
      }}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="tech-handle"
        isConnectable={false}
      />

      <div className="tech-card__strip" />

      {tech.icon && (
        <div className="tech-card__icon-wrap">
          <img
            src={`./${tech.icon}`}
            alt=""
            className="tech-card__icon"
            loading="lazy"
            draggable={false}
          />
        </div>
      )}

      <div className="tech-card__body">
        <div className="tech-card__top">
          <span className="tech-card__title" title={tech.name}>
            {tech.name}
          </span>
          <button
            type="button"
            className={`tech-card__check ${isResearched ? 'tech-card__check--on' : ''}`}
            title={
              isResearched
                ? 'Marquée comme recherchée (clic pour annuler)'
                : 'Marquer comme recherchée'
            }
            onClick={(e) => {
              e.stopPropagation();
              onToggleResearched(tech.id);
            }}
          >
            <Check size={11} strokeWidth={2.8} />
          </button>
        </div>

        <div className="tech-card__meta">
          <span className="tech-card__tier">
            {tech.tier !== null ? `T${tech.tier}` : '—'}
          </span>

          {tech.cost !== null && (
            <span className="tech-card__cost">
              {tech.cost.toLocaleString('fr-FR')}
            </span>
          )}

          {tech.kind !== 'standard' && (
            <span
              className="tech-card__kind"
              style={{ color: kindMeta.color, background: kindMeta.bg }}
            >
              {kindMeta.label}
            </span>
          )}

          {crossAreaPrereqs.map((otherArea) => (
            <span
              key={otherArea}
              className="tech-card__cross"
              style={{
                color: AREA_META[otherArea].accent,
                borderColor: AREA_META[otherArea].border,
              }}
              title={`Nécessite une tech ${AREA_META[otherArea].label}`}
            >
              ↗{AREA_META[otherArea].short}
            </span>
          ))}
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="tech-handle"
        isConnectable={false}
      />
    </div>
  );
});

export const TierHeaderNode = memo(function TierHeaderNode({ data }: NodeProps) {
  const { tier, count, accent } = data as TierHeaderNodeData;
  return (
    <div
      className="tier-header"
      style={{
        width: NODE_WIDTH,
        borderBottomColor: accent,
      }}
    >
      <span className="tier-header__label">
        {tier === 0 ? 'TIER 0 · Starter' : `TIER ${tier}`}
      </span>
      <span className="tier-header__count">{count}</span>
    </div>
  );
});

export const CategoryHeaderNode = memo(function CategoryHeaderNode({
  data,
}: NodeProps) {
  const { category, count, accent, width } = data as CategoryHeaderNodeData;
  return (
    <div className="category-header" style={{ width }}>
      <span className="category-header__dot" style={{ background: accent }} />
      <span className="category-header__label">{category}</span>
      <span className="category-header__count">{count} techs</span>
      <span className="category-header__line" />
    </div>
  );
});
