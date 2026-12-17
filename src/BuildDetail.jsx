const STAT_LABELS = [
  ['attack', 'Attack'],
  ['defense', 'Defense'],
  ['stamina', 'Stamina'],
]

// Combined stats simply add up each part's listed stats (from the Beyblade
// Wiki). Bars use a fixed scale so builds compare fairly.
const STAT_SCALE = 150

export default function BuildDetail({
  title,
  comboLabel,
  system,
  typeTag,
  parts,
  spinDirection,
  onBack,
  onEdit,
  onOpenPart,
}) {
  const knownWeights = parts.filter((part) => part.weight)
  const totalWeight = knownWeights.reduce((total, part) => total + part.weight, 0)
  const isWeightComplete = knownWeights.length === parts.length
  // A Ratchet's name ends in its height (3-60 is 6.0 mm), so use that when
  // the wiki doesn't list it.
  const ratchet = parts.find((part) => part.type === 'ratchet')
  const height =
    ratchet?.stats?.height || Number(ratchet?.name.match(/-(\d+)$/)?.[1])
  // Partial totals would undersell a build, so only add up stats when every
  // rated part has them. Lock Chips never get stats, so they don't count.
  const missingStats = parts.filter(
    (part) =>
      part.type !== 'lock-chip' &&
      !STAT_LABELS.some(([key]) => part.stats?.[key] !== undefined),
  )
  const totals = missingStats.length ? [] : STAT_LABELS.map(([key, label]) => [
    key,
    label,
    parts.reduce((total, part) => total + (part.stats?.[key] || 0), 0),
  ]).filter(([, , value]) => value > 0)
  const facts = [
    // Only show a total when every part's weight is known
    [
      'Total weight',
      isWeightComplete && totalWeight > 0
        ? `approx. ${totalWeight.toFixed(1)} g`
        : 'No official weight listed',
    ],
    spinDirection && ['Spin', spinDirection.replace('-Spin', '')],
    height && ['Height', `${(height / 10).toFixed(1)} mm`],
    ['Parts', String(parts.length)],
  ].filter(Boolean)

  return (
    <article className="part-detail build-detail" aria-labelledby="build-detail-title">
      <div className="build-detail-actions">
        <button className="part-detail-back" type="button" onClick={onBack}>
          <svg viewBox="0 0 12 8" aria-hidden="true">
            <path d="M1 1.5 6 6.5l5-5" />
          </svg>
          Back
        </button>
        <button className="collection-edit-toggle" type="button" onClick={onEdit}>
          Edit build
        </button>
      </div>

      <header className="build-detail-hero">
        <div className="build-detail-heading">
        <p className="eyebrow">Build</p>
        <h1 id="build-detail-title">{title}</h1>
        <p className="build-detail-combo">{comboLabel}</p>
        {(system || typeTag) && (
          <div className="metadata-pills">
            {system && (
              <span className="metadata-pill system-pill" data-system={system}>
                {system}
              </span>
            )}
            {typeTag}
          </div>
        )}
        </div>
        <div
          className="build-detail-images"
          aria-hidden="true"
          style={{
            '--image-columns': Math.min(
              parts.filter((part) => part.imageUrl).length,
              3,
            ),
          }}
        >
          {parts
            .filter((part) => part.imageUrl)
            .map((part) => (
              <img
                key={`${part.type}:${part.id}`}
                src={part.imageUrl}
                alt=""
                referrerPolicy="no-referrer"
              />
            ))}
        </div>
      </header>

      <section className="part-detail-card part-detail-specs" aria-label="Build specs">
        <dl className="part-detail-facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {missingStats.length > 0 && (
          <p className="build-detail-note build-detail-missing">
            No official stats listed for{' '}
            {missingStats.map((part) => part.name).join(' and ')}, so combined
            stats aren’t shown.
          </p>
        )}
        {totals.length > 0 && (
          <div className="part-detail-stats">
            {totals.map(([key, label, value]) => (
              <div className="stat-row" key={key} data-stat={key}>
                <span className="stat-label">{label}</span>
                <span className="stat-bar" aria-hidden="true">
                  <span style={{ width: `${Math.min((value / STAT_SCALE) * 100, 100)}%` }} />
                </span>
                <span className="stat-value">{value}</span>
              </div>
            ))}
            <p className="build-detail-note">Combined from each part’s stats as rated by Takara Tomy.</p>
          </div>
        )}
      </section>

      <section className="part-detail-card">
        <h2>Parts</h2>
        <ul className="build-detail-parts">
          {parts.map((part) => (
            <li key={`${part.type}:${part.id}`}>
              <button
                type="button"
                disabled={!part.canOpen}
                onClick={() => onOpenPart(part.type, part.id)}
              >
                <span className="build-detail-part-image">
                  {part.imageUrl && (
                    <img src={part.imageUrl} alt="" referrerPolicy="no-referrer" />
                  )}
                </span>
                <span className="build-detail-part-text">
                  <span className="build-detail-part-kind">{part.kindLabel}</span>
                  <span className="build-detail-part-name">{part.name}</span>
                  {(part.weight || part.battleType) && (
                    <span className="build-detail-part-meta">
                      {[part.battleType, part.weight && `approx. ${part.weight} g`]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </span>
                {part.canOpen && (
                  <svg className="build-detail-chevron" viewBox="0 0 8 12" aria-hidden="true">
                    <path d="M1.5 1 6.5 6l-5 5" />
                  </svg>
                )}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <p className="part-detail-credit">
        Weights and stats from the{' '}
        <a href="https://beyblade.fandom.com/" target="_blank" rel="noreferrer">
          Beyblade Wiki
        </a>
        , licensed under{' '}
        <a
          href="https://creativecommons.org/licenses/by-sa/3.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY-SA
        </a>
        . Tap a part for its wiki page.
      </p>
    </article>
  )
}
