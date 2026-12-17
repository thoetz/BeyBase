const PART_LABELS = {
  blade: 'Blade',
  ratchet: 'Ratchet',
  bit: 'Bit',
  'lock-chip': 'Lock Chip',
  'over-blade': 'Over Blade',
  'assist-blade': 'Assist Blade',
}

const STAT_LABELS = [
  ['attack', 'Attack'],
  ['defense', 'Defense'],
  ['stamina', 'Stamina'],
  ['dash', 'Dash'],
  ['burstResistance', 'Burst resistance'],
]

// Plain-language pointers for parts whose wiki page has no "how it's used"
// section yet. Kept general on purpose: they describe what each type is for.
const GENERAL_TIPS = {
  blade: {
    attack:
      'Attack Blades are built to hit hard. They’re usually paired with an aggressive Attack Bit, like Rush or Flat, and a low Ratchet such as a -50 or -60, so the Blade strikes opponents from underneath.',
    defense:
      'Defense Blades are made to take hits and stay put. They’re usually paired with a Bit that holds the centre of the stadium, like Ball, Needle or Hexa.',
    stamina:
      'Stamina Blades are made to outspin opponents. They’re usually paired with a rounded, low-friction Bit like Ball, Free Ball or Point.',
    balance:
      'Balance Blades mix attack, defense and stamina, so they work with lots of Bits. Try a few and see what suits the way you play.',
  },
  bit: {
    attack:
      'Attack Bits have flat or grippy tips that race around the stadium and catch the Xtreme Line for big dashes. They pair best with an Attack Blade.',
    defense:
      'Defense Bits hold their spot near the centre and resist being knocked around. They pair best with a Defense Blade or a heavy, round one.',
    stamina:
      'Stamina Bits have rounded, low-friction tips that keep spinning for longer. They pair best with a round Stamina Blade.',
    balance:
      'Balance Bits mix movement and stability, so they can switch between attacking and holding the centre.',
  },
}

const RATCHET_TIP =
  'The first number is how many protrusions the Ratchet has, and the second is its height: 60 means 6.0 mm. Lower Ratchets keep the Blade closer to the stadium floor, which suits Attack combos; taller ones raise it up.'

function getGeneralTip(partType, battleType) {
  if (partType === 'ratchet') return RATCHET_TIP
  const type = battleType?.toLowerCase().replace('defence', 'defense')
  return GENERAL_TIPS[partType]?.[type] || ''
}

export default function PartDetail({
  partType,
  name,
  altName,
  imageUrl,
  system,
  typeTag,
  details,
  ownedCount,
  builds,
  stockCombos,
  stockBlades,
  onBack,
  onOpenBuild,
  onOpenPart,
}) {
  const stats = STAT_LABELS.filter(
    ([key]) => details?.stats?.[key] !== undefined,
  )
  const height =
    details?.stats?.height ||
    (partType === 'ratchet' ? Number(name.match(/-(\d+)$/)?.[1]) : undefined)
  const about = details?.description?.length
    ? details.description
    : details?.intro || []
  const howItsUsed = details?.overall || []
  const tip = howItsUsed.length ? '' : getGeneralTip(partType, details?.type)
  const facts = [
    ['Weight', details?.weight ? `approx. ${details.weight} g` : 'No official weight listed'],
    partType === 'ratchet' && height && ['Height', `${(height / 10).toFixed(1)} mm`],
    details?.spinDirection && ['Spin', details.spinDirection.replace('-Spin', '')],
    details?.system && ['System', details.system],
    details?.releaseJP && ['Released (Japan)', details.releaseJP],
    details?.releaseUS && ['Released (US)', details.releaseUS],
  ].filter(Boolean)

  return (
    <article className="part-detail" aria-labelledby="part-detail-title">
      <button className="part-detail-back" type="button" onClick={onBack}>
        <svg viewBox="0 0 12 8" aria-hidden="true">
          <path d="M1 1.5 6 6.5l5-5" />
        </svg>
        Back
      </button>

      <header className="part-detail-hero">
        <div className="part-detail-heading">
          <p className="eyebrow">{PART_LABELS[partType]}</p>
          <h1 id="part-detail-title">{name}</h1>
          {altName && altName !== name && (
            <p className="alternate-name">Also known as: {altName}</p>
          )}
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
          <p className="part-detail-owned">
            {ownedCount > 0
              ? `You own ${ownedCount}${
                  builds.length
                    ? ` · used in ${builds.length} ${
                        builds.length === 1 ? 'build' : 'builds'
                      }`
                    : ''
                }`
              : 'Not in your collection'}
          </p>
        </div>
        {imageUrl && (
          <div className="part-detail-media">
            <img src={imageUrl} alt={`${name} ${PART_LABELS[partType]}`} referrerPolicy="no-referrer" />
          </div>
        )}
      </header>

      {(facts.length > 0 || stats.length > 0) && (
        <section className="part-detail-card part-detail-specs" aria-label="Specs">
          {facts.length > 0 && (
            <dl className="part-detail-facts">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {stats.length > 0 && (
            <div className="part-detail-stats">
              {stats.map(([key, label]) => (
                <div className="stat-row" key={key} data-stat={key}>
                  <span className="stat-label">{label}</span>
                  <span className="stat-bar" aria-hidden="true">
                    <span style={{ width: `${Math.min(details.stats[key], 100)}%` }} />
                  </span>
                  <span className="stat-value">{details.stats[key]}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {about.length > 0 && (
        <section className="part-detail-card">
          <h2>About</h2>
          {about.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </section>
      )}

      {(howItsUsed.length > 0 || tip) && (
        <section className="part-detail-card">
          <h2>{howItsUsed.length ? 'How it’s used' : 'Tips'}</h2>
          {howItsUsed.length
            ? howItsUsed.map((paragraph) => <p key={paragraph}>{paragraph}</p>)
            : <p>{tip}</p>}
        </section>
      )}

      {builds.length > 0 && (
        <section className="part-detail-card">
          <h2>Your builds with it</h2>
          <ul className="part-detail-links">
            {builds.map((build) => (
              <li key={build.id}>
                <button type="button" onClick={() => onOpenBuild(build.id)}>
                  {build.label}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {stockCombos.length > 0 && (
        <section className="part-detail-card">
          <h2>Stock combos</h2>
          <ul className="part-detail-chips">
            {stockCombos.map((combo) => (
              <li key={combo}>{combo}</li>
            ))}
          </ul>
        </section>
      )}

      {stockBlades.length > 0 && (
        <section className="part-detail-card">
          <h2>Comes stock with</h2>
          <ul className="part-detail-chips">
            {stockBlades.map((blade) => (
              <li key={blade.id}>
                <button type="button" onClick={() => onOpenPart('blade', blade.id)}>
                  {blade.name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {details?.sourceUrl && (
        <p className="part-detail-credit">
          Info from the{' '}
          <a href={details.sourceUrl} target="_blank" rel="noreferrer">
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
          .
        </p>
      )}
    </article>
  )
}
