import { useState } from 'react'
import './App.css'
import beyblades from './data/beyblades.json'
import bits from './data/bits.json'
import ratchets from './data/ratchets.json'

function App() {
  const [selectedBeybladeId, setSelectedBeybladeId] = useState('')
  const [selectedRatchetId, setSelectedRatchetId] = useState('')
  const [selectedBitId, setSelectedBitId] = useState('')
  const [naming, setNaming] = useState('takaraTomy')
  const alternateNaming = naming === 'takaraTomy' ? 'hasbro' : 'takaraTomy'
  const getName = (beyblade, company = naming) =>
    beyblade[company === 'takaraTomy' ? 'takaraTomyName' : 'hasbroName'] ||
    beyblade.name
  const selectedBeyblade = beyblades.find(
    (beyblade) => beyblade.id === selectedBeybladeId,
  )
  const selectedRatchet = ratchets.find(
    (ratchet) => ratchet.id === selectedRatchetId,
  )
  const selectedBit = bits.find((bit) => bit.id === selectedBitId)
  const defaultRatchet = ratchets.find(
    (ratchet) => ratchet.id === selectedBeyblade?.defaultRatchet,
  )
  const defaultBit = bits.find(
    (bit) => bit.name === selectedBeyblade?.defaultBitName,
  )
  const showBitSelector = Boolean(
    selectedBeyblade &&
      (!selectedBeyblade.defaultRatchet || selectedRatchet),
  )
  const buildComplete = Boolean(
    selectedBeyblade &&
      selectedBit &&
      (!selectedBeyblade.defaultRatchet || selectedRatchet),
  )
  const chosenParts = selectedBeyblade
    ? [
        {
          type: 'Blade',
          name: getName(selectedBeyblade),
          imageUrl: selectedBeyblade.imageUrl,
        },
        ...(selectedBeyblade.defaultRatchet
          ? [
              {
                type: 'Ratchet',
                name: selectedRatchet?.name || defaultRatchet?.name || selectedBeyblade.defaultRatchet,
                imageUrl: selectedRatchet?.imageUrl || defaultRatchet?.imageUrl,
              },
            ]
          : []),
        ...(selectedBeyblade.defaultBit
          ? [
              {
                type: 'Bit',
                name:
                  selectedBit?.name ||
                  selectedBeyblade.defaultBitName ||
                  selectedBeyblade.defaultBit,
                imageUrl: selectedBit?.imageUrl || defaultBit?.imageUrl,
              },
            ]
          : []),
      ]
    : []

  return (
    <main className="app-shell">
      <header className="site-header">
        <a className="wordmark" href="/" aria-label="BeyBase home">
          BEY<span>BASE</span>
        </a>
        <div className="header-controls">
          <p className="header-note">Let It Rip</p>
          <div className="naming-switch" aria-label="Default Beyblade naming">
            <button
              type="button"
              aria-pressed={naming === 'takaraTomy'}
              onClick={() => setNaming('takaraTomy')}
            >
              Takara Tomy
            </button>
            <button
              type="button"
              aria-pressed={naming === 'hasbro'}
              onClick={() => setNaming('hasbro')}
            >
              Hasbro
            </button>
          </div>
        </div>
      </header>

      <section className="beyblade-picker" aria-labelledby="picker-title">
        <p className="eyebrow">BEYBLADE X COLLECTION</p>
        <h1 id="picker-title">Build your lineup.</h1>
        <p className="intro">
          Choose a Beyblade to see its details and start tracking your battles.
        </p>

        <div className="selector-field">
          <label htmlFor="beyblade-select">Select a Beyblade</label>
          <select
            id="beyblade-select"
            value={selectedBeybladeId}
            onChange={(event) => {
              setSelectedBeybladeId(event.target.value)
              setSelectedRatchetId('')
              setSelectedBitId('')
            }}
          >
            <option value="">Choose a Beyblade...</option>
            {beyblades.map((beyblade) => (
              <option key={beyblade.id} value={beyblade.id}>
                {getName(beyblade)}
              </option>
            ))}
          </select>
        </div>

        {selectedBeyblade ? (
          <article className="beyblade-details" aria-live="polite">
            <div className="details-heading">
              <div>
                <p className="eyebrow">SELECTED BEYBLADE</p>
                <h2>{getName(selectedBeyblade)}</h2>
                {getName(selectedBeyblade, alternateNaming) !==
                  getName(selectedBeyblade) && (
                  <p className="alternate-name">
                    Also known as: {getName(selectedBeyblade, alternateNaming)}
                  </p>
                )}
                {selectedBeyblade.series && (
                  <p className="series-line">
                    <span>Series:</span>
                    <span className="series-tag">{selectedBeyblade.series}</span>
                  </p>
                )}
                {selectedBeyblade.type && (
                  <p className="series-line">
                    <span>Type:</span>
                    <span className="series-tag">{selectedBeyblade.type}</span>
                  </p>
                )}
              </div>
              <div className="image-attribution">
                <img
                  className="details-image"
                  src={selectedBeyblade.imageUrl}
                  alt={`${getName(selectedBeyblade)} product`}
                />
                {selectedBeyblade.imagePageUrl && (
                  <a
                    className="image-license"
                    href={selectedBeyblade.imagePageUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Image source
                  </a>
                )}
                {selectedBeyblade.imageLicenseUrl ||
                selectedBeyblade.imagePageUrl ? (
                  <a
                    className="image-license"
                    href={
                      selectedBeyblade.imageLicenseUrl ||
                      selectedBeyblade.imagePageUrl
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    License: {selectedBeyblade.imageLicense || 'Unverified'}
                  </a>
                ) : (
                  <span className="image-license">
                    License: {selectedBeyblade.imageLicense || 'Unverified'}
                  </span>
                )}
              </div>
            </div>
            {selectedBeyblade.defaultBit && (
              <div className="detail-row default-part-row">
                <span>Default bit</span>
                <strong>
                  {selectedBeyblade.defaultBit}
                  {selectedBeyblade.defaultBitName &&
                    ` - ${selectedBeyblade.defaultBitName}`}
                </strong>
              </div>
            )}
            {selectedBeyblade.defaultRatchet && (
              <div className="detail-row default-part-row">
                <span>Default ratchet</span>
                <strong>{selectedBeyblade.defaultRatchet}</strong>
              </div>
            )}
            <a
              className="source-link"
              href={selectedBeyblade.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              Source: {selectedBeyblade.sourceName}
            </a>
          </article>
        ) : (
          <p className="empty-state">
            Your selected Beyblade’s details will appear here.
          </p>
        )}
      </section>

      {selectedBeyblade?.defaultRatchet && (
        <section
          className="beyblade-picker ratchet-picker"
          aria-labelledby="ratchet-picker-title"
        >
          <p className="eyebrow">BEYBLADE X PARTS</p>
          <h2 id="ratchet-picker-title">Ratchet selector.</h2>
          <p className="intro">
            Browse the Ratchets catalog and select one to see its image and source.
          </p>

          <div className="selector-field">
            <label htmlFor="ratchet-select">Select a Ratchet</label>
            <select
              id="ratchet-select"
              value={selectedRatchetId}
              onChange={(event) => setSelectedRatchetId(event.target.value)}
            >
              <option value="">Choose a Ratchet...</option>
              {ratchets.map((ratchet) => (
                <option key={ratchet.id} value={ratchet.id}>
                  {ratchet.name}
                </option>
              ))}
            </select>
          </div>

          {selectedRatchet ? (
            <article className="beyblade-details" aria-live="polite">
              <div className="details-heading">
                <div>
                  <p className="eyebrow">SELECTED RATCHET</p>
                  <h2>{selectedRatchet.name}</h2>
                </div>
                <div className="image-attribution">
                  <img
                    className="details-image"
                    src={selectedRatchet.imageUrl}
                    alt={`${selectedRatchet.name} ratchet`}
                  />
                  {selectedRatchet.imagePageUrl && (
                    <a
                      className="image-license"
                      href={selectedRatchet.imagePageUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Image source
                    </a>
                  )}
                  {selectedRatchet.imageLicenseUrl ||
                  selectedRatchet.imagePageUrl ? (
                    <a
                      className="image-license"
                      href={
                        selectedRatchet.imageLicenseUrl ||
                        selectedRatchet.imagePageUrl
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      License: {selectedRatchet.imageLicense || 'Unverified'}
                    </a>
                  ) : (
                    <span className="image-license">
                      License: {selectedRatchet.imageLicense || 'Unverified'}
                    </span>
                  )}
                </div>
              </div>
              <a
                className="source-link"
                href={selectedRatchet.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Source: Beyblade Wiki
              </a>
            </article>
          ) : (
            <p className="empty-state">
              Select a Ratchet to view its image and source.
            </p>
          )}
        </section>
      )}

      {showBitSelector && (
        <section
          className="beyblade-picker bit-picker"
          aria-labelledby="bit-picker-title"
        >
        <p className="eyebrow">BEYBLADE X PARTS</p>
        <h2 id="bit-picker-title">Bit selector.</h2>
        <p className="intro">
          Browse the Bit catalog and select one to see its image and source.
        </p>

        <div className="selector-field">
          <label htmlFor="bit-select">Select a Bit</label>
          <select
            id="bit-select"
            value={selectedBitId}
            onChange={(event) => setSelectedBitId(event.target.value)}
          >
            <option value="">Choose a Bit...</option>
            {bits.map((bit) => (
              <option key={bit.id} value={bit.id}>
                {bit.name}
              </option>
            ))}
          </select>
        </div>

        {selectedBit ? (
          <article className="beyblade-details" aria-live="polite">
            <div className="details-heading">
              <div>
                <p className="eyebrow">SELECTED BIT</p>
                <h2>{selectedBit.name}</h2>
              </div>
              <div className="image-attribution">
                <img
                  className="details-image"
                  src={selectedBit.imageUrl}
                  alt={`${selectedBit.name} bit`}
                />
                {selectedBit.imagePageUrl && (
                  <a
                    className="image-license"
                    href={selectedBit.imagePageUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Image source
                  </a>
                )}
                {selectedBit.imageLicenseUrl || selectedBit.imagePageUrl ? (
                  <a
                    className="image-license"
                    href={selectedBit.imageLicenseUrl || selectedBit.imagePageUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    License: {selectedBit.imageLicense || 'Unverified'}
                  </a>
                ) : (
                  <span className="image-license">
                    License: {selectedBit.imageLicense || 'Unverified'}
                  </span>
                )}
              </div>
            </div>
            <a
              className="source-link"
              href={selectedBit.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              Source: Beyblade Wiki
            </a>
          </article>
        ) : (
          <p className="empty-state">
            Select a Bit to view its image and source.
          </p>
        )}
        </section>
      )}

      {buildComplete && chosenParts.length > 0 && (
        <section
          className="build-summary"
          aria-labelledby="build-summary-title"
          aria-live="polite"
        >
          <p className="eyebrow">CURRENT BUILD</p>
          <h2 id="build-summary-title">Chosen parts</h2>
          <div className={`parts-grid parts-grid-${chosenParts.length}`}>
            {chosenParts.map((part) => (
              <article className="part-card" key={part.type}>
                <p className="part-type">{part.type}</p>
                {part.imageUrl && (
                  <img className="part-image" src={part.imageUrl} alt="" />
                )}
                <h3>{part.name}</h3>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  )
}

export default App