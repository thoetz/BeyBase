import { useState } from 'react'
import './App.css'
import beyblades from './data/beyblades.json'
import ratchets from './data/ratchets.json'

function App() {
  const [selectedBeybladeId, setSelectedBeybladeId] = useState('')
  const [selectedRatchetId, setSelectedRatchetId] = useState('')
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
            onChange={(event) => setSelectedBeybladeId(event.target.value)}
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
              <div className="detail-row">
                <span>Default bit</span>
                <strong>{selectedBeyblade.defaultBit}</strong>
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
    </main>
  )
}

export default App