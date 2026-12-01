import { useEffect, useRef, useState } from 'react'
import './App.css'
import beyblades from './data/beyblades.json'
import bits from './data/bits.json'
import ratchets from './data/ratchets.json'
import attackTypeIcon from './assets/type-attack.png'
import defenseTypeIcon from './assets/type-defense.png'
import staminaTypeIcon from './assets/type-stamina.png'
import balanceTypeIcon from './assets/type-balance.png'

const COLLECTION_USER_ID = 'tommy'
const COLLECTION_STORAGE_KEY = `beybase:collection:${COLLECTION_USER_ID}`

function readSavedBuilds() {
  const savedBuilds = window.localStorage.getItem(COLLECTION_STORAGE_KEY)
  if (!savedBuilds) return []

  const parsedBuilds = JSON.parse(savedBuilds)
  if (!Array.isArray(parsedBuilds)) {
    throw new Error('Saved collection must be an array.')
  }

  return parsedBuilds
}

const typeIcons = {
  attack: attackTypeIcon,
  defense: defenseTypeIcon,
  defence: defenseTypeIcon,
  stamina: staminaTypeIcon,
  balance: balanceTypeIcon,
}

function TypeIcon({ type }) {
  const icon = typeIcons[type?.toLowerCase()]
  return icon ? <img className="type-icon" src={icon} alt="" aria-hidden="true" /> : null
}

function TypeTag({ type }) {
  const typeClass = {
    attack: 'type-attack',
    defense: 'type-defense',
    defence: 'type-defense',
    stamina: 'type-stamina',
    balance: 'type-balance',
  }[type?.toLowerCase()]

  return (
    <span className={`metadata-pill type-tag ${typeClass || ''}`.trim()}>
      {type}
      <TypeIcon type={type} />
    </span>
  )
}

function formatBitName(name) {
  const acronym = name
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
  return `${name} (${acronym})`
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

  const openOptions = () => {
    setQuery('')
    setIsOpen(true)
    setActiveIndex(options.findIndex((option) => option.value === value))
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
        onFocus={openOptions}
        onClick={openOptions}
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
  const [selectedDefaultSetupId, setSelectedDefaultSetupId] = useState('')
  const [naming, setNaming] = useState('takaraTomy')
  const [activeView, setActiveView] = useState('build')
  const [collectionState, setCollectionState] = useState(() => {
    try {
      return { builds: readSavedBuilds(), error: '' }
    } catch {
      return {
        builds: [],
        error: 'Tommy’s collection could not be loaded from this browser.',
      }
    }
  })
  const [collectionFeedback, setCollectionFeedback] = useState(null)
  const alternateNaming = naming === 'takaraTomy' ? 'hasbro' : 'takaraTomy'
  const getName = (beyblade, company = naming) =>
    company === 'takaraTomy'
      ? beyblade.takaraTomyName || beyblade.name
      : beyblade.hasbroName || beyblade.takaraTomyName || beyblade.name
  const beybladeOptions = beyblades
    .map((beyblade) => ({
      value: beyblade.id,
      label: getName(beyblade),
      searchText: [
        getName(beyblade),
        getName(beyblade, 'takaraTomy'),
        getName(beyblade, 'hasbro'),
        beyblade.name,
      ].join(' '),
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
  const ratchetOptions = ratchets.map((ratchet) => ({
    value: ratchet.id,
    label: ratchet.name,
    searchText: ratchet.name,
  }))
  const bitOptions = bits
    .map((bit) => ({
      value: bit.id,
      label: formatBitName(bit.name),
      searchText: `${bit.name} ${formatBitName(bit.name)}`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
  const selectedBeyblade = beyblades.find(
    (beyblade) => beyblade.id === selectedBeybladeId,
  )
  const selectedRatchet = ratchets.find(
    (ratchet) => ratchet.id === selectedRatchetId,
  )
  const selectedBit = bits.find((bit) => bit.id === selectedBitId)
  const hasIntegratedRatchet = Boolean(selectedBeyblade?.hasIntegratedRatchet)
  const defaultSetupDefinitions = selectedBeyblade?.defaultSetups?.length
    ? selectedBeyblade.defaultSetups
    : selectedBeyblade?.defaultBit
      ? [
          {
            id: 'default',
            ratchet: selectedBeyblade.defaultRatchet,
            bitName: selectedBeyblade.defaultBitName,
            bit: selectedBeyblade.defaultBit,
            sources: [],
          },
        ]
      : []
  const defaultSetups = defaultSetupDefinitions
    .map((setup, index) => {
      const ratchet = setup.ratchet
        ? ratchets.find((part) => part.name === setup.ratchet)
        : undefined
      const bit =
        bits.find((part) => part.name === setup.bitName) ||
        bits.find((part) =>
          formatBitName(part.name).endsWith(`(${setup.bit})`),
        )

      return {
        id: setup.id || `default-${index}`,
        ratchet,
        bit,
        bitCode: setup.bit,
      }
    })
    .filter((setup) => setup.bit && (hasIntegratedRatchet || setup.ratchet))
  const selectedDefaultSetup = defaultSetups.find(
    (setup) => setup.id === selectedDefaultSetupId,
  )
  const canAddDefaultSetup = defaultSetups.length > 0
  const getDefaultSetupPartsLabel = (setup) =>
    `${setup.ratchet ? `${setup.ratchet.name} + ` : ''}${formatBitName(setup.bit.name)}`
  const getDefaultSetupPillLabel = (setup) =>
    `${setup.ratchet?.name || ''}${setup.bitCode || formatBitName(setup.bit.name)}`
  const showRatchetSelector = Boolean(selectedBeyblade && !hasIntegratedRatchet)
  const showBitSelector = Boolean(
    selectedBeyblade && (hasIntegratedRatchet || selectedRatchet),
  )
  const isPartsComplete =
    (!showRatchetSelector || Boolean(selectedRatchet)) &&
    (!showBitSelector || Boolean(selectedBit))
  const placeholderBeyblade = beyblades.find(
    (beyblade) => beyblade.id === 'wizardrod',
  )
  const placeholderRatchet = ratchets.find(
    (ratchet) => ratchet.id === '1-60',
  )
  const placeholderBit = bits.find((bit) => bit.id === 'bound-spike')
  const collectionRows = collectionState.builds
    .slice()
    .reverse()
    .filter((build) => build?.userId === COLLECTION_USER_ID)
    .map((build, index) => {
      const blade = beyblades.find((item) => item.id === build.blade?.id)
      const isIntegratedRatchet = Boolean(build.ratchet?.integrated)
      const ratchet = isIntegratedRatchet
        ? null
        : ratchets.find((item) => item.id === build.ratchet?.id)
      const bit = bits.find((item) => item.id === build.bit?.id)

      return {
        id: build.id || `${build.createdAt || 'saved-build'}-${index}`,
        blade,
        ratchet,
        bit,
        bladeName: blade ? getName(blade) : build.blade?.name || 'Unknown Blade',
        ratchetName: isIntegratedRatchet
          ? ''
          : ratchet?.name || build.ratchet?.name || 'Unknown Ratchet',
        bitName: formatBitName(
          bit?.name || build.bit?.name || 'Unknown Bit',
        ),
        isIntegratedRatchet,
      }
    })
  const buildSlots = [
    {
      type: 'Blade',
      placeholderImageUrl: placeholderBeyblade.imageUrl,
      name: selectedBeyblade ? getName(selectedBeyblade) : '',
      imageUrl: selectedBeyblade?.imageUrl,
      isSelected: Boolean(selectedBeyblade),
    },
    {
      type: 'Ratchet',
      placeholderImageUrl: placeholderRatchet.imageUrl,
      name: hasIntegratedRatchet ? 'Integrated' : selectedRatchet?.name || '',
      imageUrl: selectedRatchet?.imageUrl,
      isSelected: Boolean(hasIntegratedRatchet || selectedRatchet),
    },
    {
      type: 'Bit',
      placeholderImageUrl: placeholderBit.imageUrl,
      name: selectedBit ? formatBitName(selectedBit.name) : '',
      imageUrl: selectedBit?.imageUrl,
      isSelected: Boolean(selectedBit),
    },
  ].filter((part) => part.type !== 'Ratchet' || !hasIntegratedRatchet)
  const sourceCredits = [
    selectedBeyblade && {
      part: 'Blade',
      name: getName(selectedBeyblade),
      sourceName: selectedBeyblade.sourceName || 'Source',
      sourceUrl: selectedBeyblade.sourceUrl,
      imagePageUrl: selectedBeyblade.imagePageUrl,
      imageLicense: selectedBeyblade.imageLicense || 'Unverified',
      imageLicenseUrl: selectedBeyblade.imageLicenseUrl,
    },
    !selectedBeyblade && {
      part: 'Blade placeholder',
      name: getName(placeholderBeyblade),
      sourceName: placeholderBeyblade.sourceName || 'Source',
      sourceUrl: placeholderBeyblade.sourceUrl,
      imagePageUrl: placeholderBeyblade.imagePageUrl,
      imageLicense: placeholderBeyblade.imageLicense || 'Unverified',
      imageLicenseUrl: placeholderBeyblade.imageLicenseUrl,
    },
    !selectedRatchet &&
      !hasIntegratedRatchet && {
        part: 'Ratchet placeholder',
        name: placeholderRatchet.name,
        sourceName: 'Beyblade Wiki',
        sourceUrl: placeholderRatchet.sourceUrl,
        imagePageUrl: placeholderRatchet.imagePageUrl,
        imageLicense: placeholderRatchet.imageLicense || 'Unverified',
        imageLicenseUrl: placeholderRatchet.imageLicenseUrl,
      },
    selectedRatchet && {
      part: 'Ratchet',
      name: selectedRatchet.name,
      sourceName: 'Beyblade Wiki',
      sourceUrl: selectedRatchet.sourceUrl,
      imagePageUrl: selectedRatchet.imagePageUrl,
      imageLicense: selectedRatchet.imageLicense || 'Unverified',
      imageLicenseUrl: selectedRatchet.imageLicenseUrl,
    },
    !selectedBit && {
      part: 'Bit placeholder',
      name: formatBitName(placeholderBit.name),
      sourceName: 'Beyblade Wiki',
      sourceUrl: placeholderBit.sourceUrl,
      imagePageUrl: placeholderBit.imagePageUrl,
      imageLicense: placeholderBit.imageLicense || 'Unverified',
      imageLicenseUrl: placeholderBit.imageLicenseUrl,
    },
    selectedBit && {
      part: 'Bit',
      name: formatBitName(selectedBit.name),
      sourceName: 'Beyblade Wiki',
      sourceUrl: selectedBit.sourceUrl,
      imagePageUrl: selectedBit.imagePageUrl,
      imageLicense: selectedBit.imageLicense || 'Unverified',
      imageLicenseUrl: selectedBit.imageLicenseUrl,
    },
  ].filter(Boolean)
  const collectionSourceCredits = Array.from(
    new Map(
      collectionRows
        .flatMap((row) => [
          row.blade && {
            key: `${row.id}-blade`,
            part: 'Blade',
            name: row.bladeName,
            sourceName: row.blade.sourceName || 'Source',
            sourceUrl: row.blade.sourceUrl,
            imagePageUrl: row.blade.imagePageUrl,
            imageLicense: row.blade.imageLicense || 'Unverified',
            imageLicenseUrl: row.blade.imageLicenseUrl,
          },
          !row.isIntegratedRatchet &&
            row.ratchet && {
              key: `${row.id}-ratchet`,
              part: 'Ratchet',
              name: row.ratchetName,
              sourceName: 'Beyblade Wiki',
              sourceUrl: row.ratchet.sourceUrl,
              imagePageUrl: row.ratchet.imagePageUrl,
              imageLicense: row.ratchet.imageLicense || 'Unverified',
              imageLicenseUrl: row.ratchet.imageLicenseUrl,
            },
          row.bit && {
            key: `${row.id}-bit`,
            part: 'Bit',
            name: row.bitName,
            sourceName: 'Beyblade Wiki',
            sourceUrl: row.bit.sourceUrl,
            imagePageUrl: row.bit.imagePageUrl,
            imageLicense: row.bit.imageLicense || 'Unverified',
            imageLicenseUrl: row.bit.imageLicenseUrl,
          },
        ])
        .filter(Boolean)
        .map((credit) => [
          credit.imagePageUrl || credit.sourceUrl || credit.key,
          credit,
        ]),
    ).values(),
  )
  const activeCredits =
    activeView === 'build' ? sourceCredits : collectionSourceCredits
  const hasSelections = Boolean(selectedBeyblade || selectedRatchet || selectedBit)
  const clearSelections = () => {
    setSelectedBeybladeId('')
    setSelectedRatchetId('')
    setSelectedBitId('')
    setSelectedDefaultSetupId('')
    setCollectionFeedback(null)
  }
  const clearPartSelections = () => {
    setSelectedRatchetId('')
    setSelectedBitId('')
    setCollectionFeedback(null)
  }
  const addDefaultSetup = (setup) => {
    if (!setup) return

    setSelectedRatchetId(setup.ratchet?.id || '')
    setSelectedBitId(setup.bit.id)
    setCollectionFeedback(null)
  }
  const canSaveBuild = Boolean(selectedBeyblade && isPartsComplete)
  const saveBuild = () => {
    if (
      !canSaveBuild ||
      collectionState.error ||
      !selectedBeyblade ||
      !selectedBit ||
      (!hasIntegratedRatchet && !selectedRatchet)
    ) {
      return
    }

    const savedBuild = {
      id:
        window.crypto?.randomUUID?.() ||
        `build-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      userId: COLLECTION_USER_ID,
      createdAt: new Date().toISOString(),
      blade: {
        id: selectedBeyblade.id,
        name: getName(selectedBeyblade),
      },
      ratchet: hasIntegratedRatchet
        ? { id: null, name: 'Integrated', integrated: true }
        : {
            id: selectedRatchet.id,
            name: selectedRatchet.name,
            integrated: false,
          },
      bit: {
        id: selectedBit.id,
        name: formatBitName(selectedBit.name),
      },
    }

    try {
      const builds = [...readSavedBuilds(), savedBuild]
      window.localStorage.setItem(
        COLLECTION_STORAGE_KEY,
        JSON.stringify(builds),
      )
      setCollectionState({ builds, error: '' })
      setCollectionFeedback({
        message: `Saved to ${COLLECTION_USER_ID}’s collection on this device.`,
        isError: false,
      })
    } catch {
      setCollectionFeedback({
        message:
          'Could not save this build. Browser storage may be unavailable or full.',
        isError: true,
      })
    }
  }

  return (
    <main className="app-shell">
      <header className="site-header">
        <a className="wordmark" href="/" aria-label="BeyBase home">
          BEY<span>BASE</span>
        </a>
        <nav
          className="primary-navigation"
          aria-label="Main navigation"
          data-selection={activeView}
        >
          <span
            className="segmented-control-indicator"
            aria-hidden="true"
          />
          <button
            type="button"
            aria-current={activeView === 'build' ? 'page' : undefined}
            onClick={() => setActiveView('build')}
          >
            Build
          </button>
          <button
            type="button"
            aria-current={activeView === 'collection' ? 'page' : undefined}
            onClick={() => setActiveView('collection')}
          >
            My collection
          </button>
        </nav>
        <div className="header-controls">
          <div
            className="naming-switch"
            aria-label="Default Beyblade naming"
            data-selection={naming}
          >
            <span
              className="segmented-control-indicator"
              aria-hidden="true"
            />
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

      {activeView === 'build' ? (
        <>
      <section
        className={`beyblade-picker ${
          selectedBeyblade ? 'has-selection' : 'is-guiding'
        }`}
        aria-labelledby="picker-title"
      >
        <div className="picker-heading">
          <h1 id="picker-title">Build your lineup.</h1>
          {selectedBeyblade && (
            <button
              className="clear-selections-button"
              type="button"
              aria-label="Clear selected Beyblade"
              onClick={clearSelections}
            >
              Clear
            </button>
          )}
        </div>

        <div className="selector-field">
          <label htmlFor="beyblade-select">Select a Beyblade</label>
          <SearchableSelect
            id="beyblade-select"
            label="Select a Beyblade"
            options={beybladeOptions}
            value={selectedBeybladeId}
            placeholder="Search by name..."
            onChange={(value) => {
              setSelectedBeybladeId(value)
              setSelectedRatchetId('')
              setSelectedBitId('')
              setSelectedDefaultSetupId('')
              setCollectionFeedback(null)
            }}
          />
        </div>

        {selectedBeyblade && (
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
                {(selectedBeyblade.system || selectedBeyblade.type) && (
                  <div className="metadata-pills">
                    {selectedBeyblade.system && (
                      <span
                        className="metadata-pill system-pill"
                        data-system={selectedBeyblade.system}
                      >
                        {selectedBeyblade.system}
                      </span>
                    )}
                    {selectedBeyblade.type && (
                      <TypeTag type={selectedBeyblade.type} />
                    )}
                  </div>
                )}
              </div>
              <div className="details-media">
                <img
                  className="details-image"
                  src={selectedBeyblade.imageUrl}
                  alt={`${getName(selectedBeyblade)} product`}
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
            {defaultSetups.length === 1 && (
              <div className="detail-row default-part-row">
                <span>Stock combo</span>
                <strong>{getDefaultSetupPartsLabel(defaultSetups[0])}</strong>
              </div>
            )}
            <div className="default-setup-action">
              <div className="default-setup-copy">
                <p className="eyebrow">Stock setup</p>
                <p>
                  {defaultSetups.length > 1
                    ? `Choose from ${defaultSetups.length} documented stock combos.`
                    : canAddDefaultSetup
                      ? 'Quickly add the documented stock combo.'
                    : 'Default parts are not available for this Beyblade yet.'}
                </p>
              </div>
              {defaultSetups.length === 1 && (
                <button
                  className="default-setup-button"
                  type="button"
                  onClick={() => addDefaultSetup(defaultSetups[0])}
                  title="Replace the selected Ratchet and Bit with this stock combo."
                >
                  Add default
                </button>
              )}
              {defaultSetups.length > 1 && (
                <>
                  <div
                    className="default-setup-options"
                    role="group"
                    aria-label="Choose a stock combo"
                  >
                    {defaultSetups.map((setup) => (
                      <button
                        className="default-setup-option"
                        type="button"
                        key={setup.id}
                        aria-pressed={selectedDefaultSetupId === setup.id}
                        onClick={() => setSelectedDefaultSetupId(setup.id)}
                        title={getDefaultSetupPartsLabel(setup)}
                      >
                        {getDefaultSetupPillLabel(setup)}
                      </button>
                    ))}
                  </div>
                  <button
                    className="default-setup-button default-setup-apply"
                    type="button"
                    disabled={!selectedDefaultSetup}
                    onClick={() => addDefaultSetup(selectedDefaultSetup)}
                    title="Replace the selected Ratchet and Bit with the chosen stock combo."
                  >
                    Add selected combo
                  </button>
                </>
              )}
              {!canAddDefaultSetup && (
                <button
                  className="default-setup-button"
                  type="button"
                  disabled
                  title="Default Ratchet and Bit data is not available for this Beyblade."
                >
                  Add default
                </button>
              )}
            </div>
          </article>
        )}
      </section>

      {(showRatchetSelector || showBitSelector) && (
        <section
          className={`beyblade-picker parts-picker ${
            isPartsComplete ? 'has-selection' : 'is-guiding'
          }`}
          aria-labelledby="parts-picker-title"
        >
          <div className="parts-picker-header">
            <h2 id="parts-picker-title" className="eyebrow">
              Selected Parts
            </h2>
            {(selectedRatchet || selectedBit) && (
              <button
                className="clear-selections-button"
                type="button"
                aria-label="Clear selected parts"
                onClick={clearPartSelections}
              >
                Clear
              </button>
            )}
          </div>
          <div
            className={`part-selectors ${
              showRatchetSelector && showBitSelector
                ? ''
                : 'part-selectors-single'
            }`}
          >
            {showRatchetSelector && (
              <div className="part-selector">
                <div className="selector-field">
                  <label htmlFor="ratchet-select">Select a Ratchet</label>
                  <SearchableSelect
                    id="ratchet-select"
                    label="Select a Ratchet"
                    options={ratchetOptions}
                    value={selectedRatchetId}
                    placeholder="Search Ratchets..."
                    onChange={(value) => {
                      setSelectedRatchetId(value)
                      setCollectionFeedback(null)
                    }}
                  />
                </div>
                {selectedRatchet && (
                  <div className="selected-part" aria-live="polite">
                    <img
                      src={selectedRatchet.imageUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                    />
                    <span>{selectedRatchet.name}</span>
                  </div>
                )}
              </div>
            )}
            {showBitSelector && (
              <div className="part-selector">
                <div className="selector-field">
                  <label htmlFor="bit-select">Select a Bit</label>
                  <SearchableSelect
                    id="bit-select"
                    label="Select a Bit"
                    options={bitOptions}
                    value={selectedBitId}
                    placeholder="Search Bits..."
                    onChange={(value) => {
                      setSelectedBitId(value)
                      setCollectionFeedback(null)
                    }}
                  />
                </div>
                {selectedBit && (
                  <div className="selected-part" aria-live="polite">
                    <img
                      src={selectedBit.imageUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                    />
                    <span>{formatBitName(selectedBit.name)}</span>
                    {selectedBit.type && <TypeTag type={selectedBit.type} />}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      <section
        className="build-summary"
        aria-labelledby="build-summary-title"
        aria-live="polite"
      >
        <div className="build-summary-header">
          <h2 id="build-summary-title" className="eyebrow">
            Current build
          </h2>
          <div className="build-summary-actions">
            <button
              className="save-build-button"
              type="button"
              disabled={!canSaveBuild || Boolean(collectionState.error)}
              title={
                collectionState.error
                  ? 'Collection storage is unavailable.'
                  : canSaveBuild
                    ? `Save this build to ${COLLECTION_USER_ID}’s collection on this device.`
                    : 'Select a Beyblade and all required parts to save this build.'
              }
              onClick={saveBuild}
            >
              Save to collection
            </button>
            {hasSelections && (
              <button
                className="clear-selections-button"
                type="button"
                aria-label="Clear all selections"
                onClick={clearSelections}
              >
                Clear
              </button>
            )}
          </div>
        </div>
        {(collectionState.error || collectionFeedback) && (
          <p
            className={`collection-feedback${
              collectionState.error || collectionFeedback?.isError
                ? ' is-error'
                : ''
            }`}
            role="status"
          >
            {collectionState.error || collectionFeedback?.message}
          </p>
        )}
        <div className={`parts-grid parts-grid-${buildSlots.length}`}>
          {buildSlots.map((part) => (
            <article
              className={`part-card ${
                part.isSelected ? 'part-card-selected' : 'part-card-empty'
              }`}
              key={part.type}
            >
              <p className="part-type">{part.type}</p>
              <div className="part-card-content">
                {part.imageUrl ? (
                  <img
                    className="part-image"
                    src={part.imageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                  />
                ) : part.placeholderImageUrl && !part.isSelected ? (
                  <img
                    className="part-image part-image-placeholder"
                    src={part.placeholderImageUrl}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="part-image-placeholder" aria-hidden="true" />
                )}
                <h3>{part.name || 'Not selected'}</h3>
              </div>
            </article>
          ))}
        </div>
      </section>
        </>
      ) : (
        <section
          className="collection-page"
          aria-labelledby="collection-title"
        >
          <div className="collection-page-header">
            <h1 id="collection-title">My collection</h1>
            <div className="collection-page-actions">
              <span>
                {collectionRows.length}{' '}
                {collectionRows.length === 1 ? 'build' : 'builds'}
              </span>
              <button
                className="collection-new-build-button"
                type="button"
                onClick={() => {
                  clearSelections()
                  setActiveView('build')
                }}
              >
                New build
              </button>
            </div>
          </div>
          {collectionState.error ? (
            <p className="collection-empty is-error">{collectionState.error}</p>
          ) : collectionRows.length === 0 ? (
            <p className="collection-empty">
              No builds saved yet. Complete a build and select “Save to
              collection” to add one.
            </p>
          ) : (
            <div className="collection-table-scroll">
              <table className="collection-table">
                <thead>
                  <tr>
                    <th scope="col">Build</th>
                    <th scope="col">Parts</th>
                  </tr>
                </thead>
                <tbody>
                  {collectionRows.map((row) => (
                    <tr key={row.id}>
                      <td className="collection-build-name">
                        {[row.bladeName, row.ratchetName, row.bitName]
                          .filter(Boolean)
                          .join(' · ')}
                      </td>
                      <td>
                        <div className="collection-parts">
                          {row.blade?.imageUrl && (
                            <img
                              className="collection-part-image"
                              src={row.blade.imageUrl}
                              alt={`${row.bladeName} blade`}
                              title={`Blade: ${row.bladeName}`}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                            />
                          )}
                          {row.ratchet?.imageUrl && (
                            <img
                              className="collection-part-image"
                              src={row.ratchet.imageUrl}
                              alt={`${row.ratchetName} Ratchet`}
                              title={`Ratchet: ${row.ratchetName}`}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                            />
                          )}
                          {row.bit?.imageUrl && (
                            <img
                              className="collection-part-image"
                              src={row.bit.imageUrl}
                              alt={`${row.bitName} Bit`}
                              title={`Bit: ${row.bitName}`}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeCredits.length > 0 && (
        <footer
          className={`credits-footer${
            activeView === 'collection' ? ' credits-footer-collection' : ''
          }`}
        >
          <details className="credits-details">
            <summary>Sources &amp; image credits</summary>
            <ul className="credits-list">
              {activeCredits.map((credit) => (
                <li
                  className="credit-entry"
                  key={credit.key || credit.part}
                >
                  <strong className="credit-label">
                    {credit.part}: {credit.name}
                  </strong>
                  <div className="credit-links">
                    {credit.sourceUrl && (
                      <a
                        href={credit.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Source: {credit.sourceName}
                      </a>
                    )}
                    {credit.imagePageUrl && (
                      <a
                        href={credit.imagePageUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Image source
                      </a>
                    )}
                    <span>
                      License:{' '}
                      {credit.imageLicenseUrl || credit.imagePageUrl ? (
                        <a
                          href={
                            credit.imageLicenseUrl || credit.imagePageUrl
                          }
                          target="_blank"
                          rel="noreferrer"
                        >
                          {credit.imageLicense}
                        </a>
                      ) : (
                        credit.imageLicense
                      )}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </details>
        </footer>
      )}
    </main>
  )
}

export default App