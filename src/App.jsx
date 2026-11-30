import { useEffect, useRef, useState } from 'react'
import './App.css'
import beyblades from './data/beyblades.json'
import bits from './data/bits.json'
import ratchets from './data/ratchets.json'

function TypeIcon({ type }) {
  const icon = type?.toLowerCase()

  if (icon === 'attack') {
    return (
      <svg className="type-icon" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M11.5 1.5 4 11h5l-.5 7.5L16 8h-5l.5-6.5Z" fill="currentColor" />
      </svg>
    )
  }

  if (icon === 'defense') {
    return (
      <svg className="type-icon" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M10 2 16 4v5c0 4-2.5 7-6 9-3.5-2-6-5-6-9V4l6-2Z" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    )
  }

  if (icon === 'stamina') {
    return (
      <svg className="type-icon" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="10" cy="10" r="2" fill="currentColor" />
      </svg>
    )
  }

  if (icon === 'balance') {
    return (
      <svg className="type-icon" viewBox="0 0 20 20" aria-hidden="true">
        <path d="m10 2 8 8-8 8-8-8 8-8Z" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M10 6v8M6 10h8" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    )
  }

  return null
}

function TypeTag({ type }) {
  return (
    <span className="series-tag type-tag">
      {type}
      <TypeIcon type={type} />
    </span>
  )
}

function SearchableSelect({ id, label, options, value, onChange, placeholder }) {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(-1)
  const controlRef = useRef(null)
  const activeOptionRef = useRef(null)
  const selectedOption = options.find((option) => option.value === value)
  const filteredOptions = options.filter((option) =>
    option.searchText.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  )

  useEffect(() => {
    const dismissIfOutside = (event) => {
      if (!controlRef.current?.contains(event.target)) {
        setIsOpen(false)
        setQuery('')
      }
    }

    document.addEventListener('pointerdown', dismissIfOutside)
    document.addEventListener('focusin', dismissIfOutside)
    return () => {
      document.removeEventListener('pointerdown', dismissIfOutside)
      document.removeEventListener('focusin', dismissIfOutside)
    }
  }, [])

  useEffect(() => {
    activeOptionRef.current?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  const chooseOption = (option) => {
    onChange(option.value)
    setQuery('')
    setIsOpen(false)
    setActiveIndex(-1)
  }

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setIsOpen(true)
      setActiveIndex((index) =>
        filteredOptions.length ? (index + 1) % filteredOptions.length : -1,
      )
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setIsOpen(true)
      setActiveIndex((index) =>
        filteredOptions.length
          ? (index <= 0 ? filteredOptions.length : index) - 1
          : -1,
      )
    } else if (event.key === 'Enter' && isOpen && activeIndex >= 0) {
      event.preventDefault()
      chooseOption(filteredOptions[activeIndex])
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault()
      setIsOpen(false)
      setQuery('')
      setActiveIndex(-1)
    }
  }

  return (
    <div className="selector-control" ref={controlRef}>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={`${id}-options`}
        aria-activedescendant={
          isOpen && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined
        }
        autoComplete="off"
        placeholder={placeholder}
        value={isOpen ? query : selectedOption?.label || ''}
        onFocus={() => {
          setQuery('')
          setIsOpen(true)
          setActiveIndex(options.findIndex((option) => option.value === value))
        }}
        onChange={(event) => {
          setQuery(event.target.value)
          setActiveIndex(0)
          setIsOpen(true)
        }}
        onKeyDown={handleKeyDown}
      />
      <span className="selector-arrow" aria-hidden="true" />
      {isOpen && (
        <div className="selector-options" id={`${id}-options`} role="listbox">
          {filteredOptions.length ? (
            filteredOptions.map((option, index) => (
              <div
                id={`${id}-option-${index}`}
                key={option.value}
                ref={index === activeIndex ? activeOptionRef : null}
                className={`selector-option${index === activeIndex ? ' is-active' : ''}${option.value === value ? ' is-selected' : ''}`}
                role="option"
                aria-selected={option.value === value}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseOption(option)}
              >
                {option.label}
              </div>
            ))
          ) : (
            <p className="selector-no-results">No matching options</p>
          )}
        </div>
      )}
    </div>
  )
}

function App() {
  const [selectedBeybladeId, setSelectedBeybladeId] = useState('')
  const [selectedRatchetId, setSelectedRatchetId] = useState('')
  const [selectedBitId, setSelectedBitId] = useState('')
  const [naming, setNaming] = useState('takaraTomy')
  const alternateNaming = naming === 'takaraTomy' ? 'hasbro' : 'takaraTomy'
  const getName = (beyblade, company = naming) =>
    beyblade[company === 'takaraTomy' ? 'takaraTomyName' : 'hasbroName'] ||
    beyblade.name
  const beybladeOptions = beyblades.map((beyblade) => ({
    value: beyblade.id,
    label: getName(beyblade),
    searchText: [
      getName(beyblade),
      getName(beyblade, 'takaraTomy'),
      getName(beyblade, 'hasbro'),
      beyblade.name,
    ].join(' '),
  }))
  const ratchetOptions = ratchets.map((ratchet) => ({
    value: ratchet.id,
    label: ratchet.name,
    searchText: ratchet.name,
  }))
  const bitOptions = bits.map((bit) => ({
    value: bit.id,
    label: bit.name,
    searchText: bit.name,
  }))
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
    selectedBeyblade && selectedRatchet,
  )
  const buildComplete = Boolean(
    selectedBeyblade &&
      selectedRatchet &&
      selectedBit,
  )
  const chosenParts = selectedBeyblade
    ? [
        {
          type: 'Blade',
          name: getName(selectedBeyblade),
          imageUrl: selectedBeyblade.imageUrl,
        },
        ...(selectedBeyblade.defaultRatchet || selectedRatchet
          ? [
              {
                type: 'Ratchet',
                name: selectedRatchet?.name || defaultRatchet?.name || selectedBeyblade.defaultRatchet,
                imageUrl: selectedRatchet?.imageUrl || defaultRatchet?.imageUrl,
              },
            ]
          : []),
        ...(selectedBeyblade.defaultBit || selectedBit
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
          <SearchableSelect
            id="beyblade-select"
            label="Select a Beyblade"
            options={beybladeOptions}
            value={selectedBeybladeId}
            placeholder="Search or choose a Beyblade..."
            onChange={(value) => {
              setSelectedBeybladeId(value)
              setSelectedRatchetId('')
              setSelectedBitId('')
            }}
          />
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
                    <TypeTag type={selectedBeyblade.type} />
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

      {selectedBeyblade && (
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
            <SearchableSelect
              id="ratchet-select"
              label="Select a Ratchet"
              options={ratchetOptions}
              value={selectedRatchetId}
              placeholder="Search or choose a Ratchet..."
              onChange={setSelectedRatchetId}
            />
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
          <SearchableSelect
            id="bit-select"
            label="Select a Bit"
            options={bitOptions}
            value={selectedBitId}
            placeholder="Search or choose a Bit..."
            onChange={setSelectedBitId}
          />
        </div>

        {selectedBit ? (
          <article className="beyblade-details" aria-live="polite">
            <div className="details-heading">
              <div>
                <p className="eyebrow">SELECTED BIT</p>
                <h2>{selectedBit.name}</h2>
                  {selectedBit.type && (
                    <p className="series-line">
                      <span>Type:</span>
                      <TypeTag type={selectedBit.type} />
                    </p>
                  )}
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
              <article className={`part-card part-card-${part.type.toLowerCase()}`} key={part.type}>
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