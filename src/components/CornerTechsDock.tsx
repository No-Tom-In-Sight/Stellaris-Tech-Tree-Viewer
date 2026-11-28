import { useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles, Repeat } from 'lucide-react';
import { AREA_META, KIND_META, type TechArea, type Technology } from '../types/tech';

interface CornerTechsDockProps {
  area: TechArea;
  cornerTechs: Technology[];
  selectedId: string | null;
  researchedIds: Set<string>;
  onSelectTech: (tech: Technology) => void;
}

export function CornerTechsDock({
  area,
  cornerTechs,
  selectedId,
  researchedIds,
  onSelectTech,
}: CornerTechsDockProps) {
  const [expanded, setExpanded] = useState(false);

  if (cornerTechs.length === 0) return null;

  const areaMeta = AREA_META[area];
  const repeatables = cornerTechs.filter((t) => t.kind === 'repeatable');
  const specials = cornerTechs.filter((t) => t.kind !== 'repeatable');

  return (
    <div
      className={`corner-dock ${expanded ? 'corner-dock--open' : ''}`}
      style={{ ['--area-accent' as string]: areaMeta.accent }}
    >
      <button
        type="button"
        className="corner-dock__toggle"
        onClick={() => setExpanded((prev) => !prev)}
      >
        <Sparkles size={13} style={{ color: areaMeta.accent }} />
        <span className="corner-dock__title">
          Hors-arbre ({cornerTechs.length})
        </span>
        <span className="corner-dock__subtitle">
          {repeatables.length > 0 ? `${repeatables.length} répét.` : ''}
          {repeatables.length > 0 && specials.length > 0 ? ' · ' : ''}
          {specials.length > 0 ? `${specials.length} spéc.` : ''}
        </span>
        {expanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
      </button>

      {expanded && (
        <div className="corner-dock__body">
          <p className="corner-dock__hint">
            Technologies répétables ou issues d’événements / acquisitions
            isolées du tronc principal.
          </p>

          {repeatables.length > 0 && (
            <div className="corner-group">
              <div className="corner-group__header">
                <Repeat size={11} /> Répétables ({repeatables.length})
              </div>
              <div className="corner-list">
                {repeatables.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`corner-item ${selectedId === t.id ? 'corner-item--active' : ''} ${researchedIds.has(t.id) ? 'corner-item--done' : ''}`}
                    onClick={() => onSelectTech(t)}
                  >
                    {t.icon ? (
                      <img
                        src={`./${t.icon}`}
                        alt=""
                        className="corner-item__icon"
                        loading="lazy"
                      />
                    ) : (
                      <span
                        className="corner-item__dot"
                        style={{ background: KIND_META.repeatable.color }}
                      />
                    )}
                    <span className="corner-item__name">{t.name}</span>
                    <span className="corner-item__cat">{t.category}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {specials.length > 0 && (
            <div className="corner-group">
              <div className="corner-group__header">
                <Sparkles size={11} /> Événements / Spéciales ({specials.length})
              </div>
              <div className="corner-list">
                {specials.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`corner-item ${selectedId === t.id ? 'corner-item--active' : ''} ${researchedIds.has(t.id) ? 'corner-item--done' : ''}`}
                    onClick={() => onSelectTech(t)}
                  >
                    {t.icon ? (
                      <img
                        src={`./${t.icon}`}
                        alt=""
                        className="corner-item__icon"
                        loading="lazy"
                      />
                    ) : (
                      <span
                        className="corner-item__dot"
                        style={{ background: KIND_META[t.kind].color }}
                      />
                    )}
                    <span className="corner-item__name">{t.name}</span>
                    <span className="corner-item__cat">
                      {t.tier !== null ? `T${t.tier}` : '—'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
