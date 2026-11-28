import { Check, ExternalLink, X, ArrowRight, ArrowLeft } from 'lucide-react';
import { AREA_META, KIND_META, type Technology } from '../types/tech';

interface DetailPanelProps {
  tech: Technology | null;
  techById: Map<string, Technology>;
  isResearched: boolean;
  onToggleResearched: (id: string) => void;
  onSelectTech: (tech: Technology) => void;
  onClose: () => void;
}

export function DetailPanel({
  tech,
  techById,
  isResearched,
  onToggleResearched,
  onSelectTech,
  onClose,
}: DetailPanelProps) {
  if (!tech) return null;

  const areaMeta = AREA_META[tech.area];
  const kindMeta = KIND_META[tech.kind];

  const prereqTechs = tech.prerequisites
    .map((id) => techById.get(id))
    .filter((t): t is Technology => Boolean(t));

  const unlockTechs = tech.unlocks
    .map((id) => techById.get(id))
    .filter((t): t is Technology => Boolean(t));

  return (
    <aside
      className="detail-panel"
      style={{ ['--area-accent' as string]: areaMeta.accent }}
    >
      <div className="detail-panel__header">
        <div className="detail-panel__badges">
          <span
            className="badge"
            style={{
              color: areaMeta.accent,
              background: areaMeta.accentSoft,
              borderColor: areaMeta.border,
            }}
          >
            {areaMeta.label} · {tech.category}
          </span>
          <span className="badge badge--neutral">
            {tech.tier !== null ? `Tier ${tech.tier}` : 'Hors-tier'}
          </span>
          {tech.kind !== 'standard' && (
            <span
              className="badge"
              style={{ color: kindMeta.color, background: kindMeta.bg }}
            >
              {kindMeta.label}
            </span>
          )}
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={onClose}
          title="Fermer"
        >
          <X size={16} />
        </button>
      </div>

      <div className="detail-panel__content">
        <div className="detail-panel__hero">
          {tech.icon && (
            <img
              src={`./${tech.icon}`}
              alt={tech.name}
              className="detail-panel__icon"
              width={52}
              height={52}
            />
          )}
          <div className="detail-panel__hero-text">
            <h2 className="detail-panel__title">{tech.name}</h2>
            {tech.subcategory && (
              <div className="detail-panel__sub">{tech.subcategory}</div>
            )}
          </div>
        </div>

        {tech.description && (
          <p className="detail-panel__desc">{tech.description}</p>
        )}

        <div className="detail-panel__actions">
          <button
            type="button"
            className={`primary-toggle ${isResearched ? 'primary-toggle--on' : ''}`}
            onClick={() => onToggleResearched(tech.id)}
          >
            <Check size={14} />
            {isResearched ? 'Recherchée' : 'Marquer comme recherchée'}
          </button>

          <a
            href={tech.wikiUrl}
            target="_blank"
            rel="noreferrer"
            className="wiki-link"
          >
            Wiki <ExternalLink size={13} />
          </a>
        </div>

        <div className="detail-stats">
          <div className="detail-stat">
            <span className="detail-stat__label">Coût de base</span>
            <span className="detail-stat__val">
              {tech.cost !== null
                ? tech.cost.toLocaleString('fr-FR')
                : tech.costLabel || 'Départ / Spécial'}
            </span>
          </div>
          {tech.drawWeight && (
            <div className="detail-stat">
              <span className="detail-stat__label">Draw weight</span>
              <span className="detail-stat__val detail-stat__val--sm">
                {tech.drawWeight}
              </span>
            </div>
          )}
        </div>

        {tech.effects.length > 0 && (
          <section className="detail-section">
            <h3 className="detail-section__title">Effets & déblocages</h3>
            <ul className="detail-list">
              {tech.effects.map((eff, idx) => (
                <li key={idx}>{eff}</li>
              ))}
            </ul>
          </section>
        )}

        {(prereqTechs.length > 0 || tech.otherPrerequisites.length > 0) && (
          <section className="detail-section">
            <h3 className="detail-section__title">
              <ArrowLeft size={13} /> Prérequis
            </h3>

            {prereqTechs.length > 0 && (
              <div className="chip-list">
                {prereqTechs.map((pre) => {
                  const pMeta = AREA_META[pre.area];
                  return (
                    <button
                      key={pre.id}
                      type="button"
                      className="tech-chip"
                      style={{ borderColor: pMeta.border }}
                      onClick={() => onSelectTech(pre)}
                    >
                      {pre.icon ? (
                        <img
                          src={`./${pre.icon}`}
                          alt=""
                          className="tech-chip__icon"
                          loading="lazy"
                        />
                      ) : (
                        <span
                          className="tech-chip__dot"
                          style={{ background: pMeta.accent }}
                        />
                      )}
                      <span>{pre.name}</span>
                      <span className="tech-chip__tier">
                        {pre.tier !== null ? `T${pre.tier}` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {tech.otherPrerequisites.length > 0 && (
              <ul className="detail-list detail-list--muted">
                {tech.otherPrerequisites.map((cond, idx) => (
                  <li key={idx}>{cond}</li>
                ))}
              </ul>
            )}
          </section>
        )}

        {unlockTechs.length > 0 && (
          <section className="detail-section">
            <h3 className="detail-section__title">
              <ArrowRight size={13} /> Débloque ({unlockTechs.length})
            </h3>
            <div className="chip-list">
              {unlockTechs.map((next) => {
                const nMeta = AREA_META[next.area];
                return (
                  <button
                    key={next.id}
                    type="button"
                    className="tech-chip"
                    style={{ borderColor: nMeta.border }}
                    onClick={() => onSelectTech(next)}
                  >
                    {next.icon ? (
                      <img
                        src={`./${next.icon}`}
                        alt=""
                        className="tech-chip__icon"
                        loading="lazy"
                      />
                    ) : (
                      <span
                        className="tech-chip__dot"
                        style={{ background: nMeta.accent }}
                      />
                    )}
                    <span>{next.name}</span>
                    <span className="tech-chip__tier">
                      {next.tier !== null ? `T${next.tier}` : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {tech.dlc.length > 0 && (
          <section className="detail-section">
            <h3 className="detail-section__title">DLC requis</h3>
            <div className="chip-list">
              {tech.dlc.map((d) => (
                <span key={d} className="badge badge--neutral">
                  {d}
                </span>
              ))}
            </div>
          </section>
        )}
      </div>
    </aside>
  );
}
