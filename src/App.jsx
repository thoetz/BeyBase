import { useEffect, useRef, useState } from 'react'
import './App.css'
import beyblades from './data/beyblades.json'
import bits from './data/bits.json'
import ratchets from './data/ratchets.json'
import assistBlades from './data/assist-blades.json'
import cxBlades from './data/cx-blades.json'
import lockChips from './data/lock-chips.json'
import overBlades from './data/over-blades.json'
import myCollection from './data/my-collection.json'
import partDetails from './data/part-details.json'
import PartDetail from './PartDetail.jsx'
import BuildDetail from './BuildDetail.jsx'
import attackTypeIcon from './assets/type-attack.png'
import defenseTypeIcon from './assets/type-defense.png'
import staminaTypeIcon from './assets/type-stamina.png'
import balanceTypeIcon from './assets/type-balance.png'
import logoWhite from './assets/mybeys-logo-white.png'

const COLLECTION_USER_ID = 'tommy'
const LEGACY_COLLECTION_STORAGE_KEY = `beybase:collection:${COLLECTION_USER_ID}`
const COLLECTION_DATA_STORAGE_KEY = `beybase:data:${COLLECTION_USER_ID}`

function inventoryFromBuilds(builds) {
  const parts = new Map()

  const addPart = (type, part) => {
    if (!part || part.integrated) return

    const key = `${type}:${part.id || part.name?.toLocaleLowerCase()}`
    const inventoryPart = parts.get(key)
    if (inventoryPart) {
      inventoryPart.quantity += 1
      return
    }

    parts.set(key, {
      id: part.id || null,
      type,
      name: part.name || `Unknown ${type}`,
      quantity: 1,
    })
  }

  builds.forEach((build) => {
    if (build?.userId && build.userId !== COLLECTION_USER_ID) return
    addPart('blade', build.blade)
    addPart('ratchet', build.ratchet)
    addPart('bit', build.bit)
    addPart('lock-chip', build.lockChip)
    addPart('over-blade', build.overBlade)
    addPart('assist-blade', build.assistBlade)
  })

  return Array.from(parts.values())
}

function readCollectionData() {
  const storedData = window.localStorage.getItem(COLLECTION_DATA_STORAGE_KEY)
  if (storedData) {
    const parsedData = JSON.parse(storedData)
    if (
      !parsedData ||
      !Array.isArray(parsedData.parts) ||
      !Array.isArray(parsedData.builds)
    ) {
      throw new Error('Saved collection data is invalid.')
    }
    return parsedData
  }

  const legacyCollection = window.localStorage.getItem(
    LEGACY_COLLECTION_STORAGE_KEY,
  )
  if (!legacyCollection) return { parts: [], builds: [] }

  const builds = JSON.parse(legacyCollection)
  if (!Array.isArray(builds)) {
    throw new Error('Saved collection must be an array.')
  }

  return { parts: inventoryFromBuilds(builds), builds }
}

function writeCollectionData(data) {
  window.localStorage.setItem(
    COLLECTION_DATA_STORAGE_KEY,
    JSON.stringify({ parts: data.parts, builds: data.builds }),
  )
}

const NAMING_STORAGE_KEY = 'beybase:naming'
const BUILD_TYPE_ORDER = ['attack', 'defense', 'stamina', 'balance']
const normalizeType = (type) => (type === 'defence' ? 'defense' : type)
const BUILD_SYSTEMS = ['BX', 'UX', 'CX']
const SYNCED_ENTRIES_STORAGE_KEY = `beybase:synced-entries:${COLLECTION_USER_ID}`
const SYNCED_ENTRY_DATE = '2026-12-13T00:00:00.000Z'

// Merges src/data/my-collection.json into this browser's collection. Each
// entry is applied once per browser, so adding a new entry to the file
// syncs just that entry everywhere the app is opened.
function loadCollectionData() {
  const data = readCollectionData()
  let appliedIds
  try {
    appliedIds = new Set(
      JSON.parse(
        window.localStorage.getItem(SYNCED_ENTRIES_STORAGE_KEY) || '[]',
      ),
    )
  } catch {
    appliedIds = new Set()
  }

  const newEntries = myCollection.entries.filter(
    (entry) => !appliedIds.has(entry.id),
  )
  if (newEntries.length === 0) return data

  const parts = addPartsToInventory(
    data.parts,
    newEntries.flatMap((entry) => entry.parts),
  )
  const builds = [...data.builds]
  newEntries.forEach((entry) => {
    const build = {
      ...entry.build,
      userId: COLLECTION_USER_ID,
      createdAt: SYNCED_ENTRY_DATE,
    }
    if (!builds.some((saved) => isSameBuild(saved, build))) builds.push(build)
    appliedIds.add(entry.id)
  })

  writeCollectionData({ parts, builds })
  window.localStorage.setItem(
    SYNCED_ENTRIES_STORAGE_KEY,
    JSON.stringify([...appliedIds]),
  )
  return { parts, builds }
}

function readNamingPreference() {
  try {
    const stored = window.localStorage.getItem(NAMING_STORAGE_KEY)
    return stored === 'hasbro' ? 'hasbro' : 'takaraTomy'
  } catch {
    return 'takaraTomy'
  }
}

function createBuildMeta() {
  return {
    id:
      window.crypto?.randomUUID?.() ||
      `build-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    userId: COLLECTION_USER_ID,
    createdAt: new Date().toISOString(),
  }
}

function addPartsToInventory(currentParts, newParts) {
  const parts = currentParts.map((part) => ({ ...part }))
  newParts.forEach((newPart) => {
    const quantity = newPart.quantity || 1
    const existingPart = parts.find(
      (part) => part.type === newPart.type && part.id === newPart.id,
    )
    if (existingPart) {
      existingPart.quantity += quantity
    } else {
      parts.push({ ...newPart, quantity })
    }
  })
  return parts
}

function isSameBuild(first, second) {
  const firstIsIntegrated = Boolean(first.ratchet?.integrated)
  const secondIsIntegrated = Boolean(second.ratchet?.integrated)

  return (
    first.blade?.id === second.blade?.id &&
    first.bit?.id === second.bit?.id &&
    first.lockChip?.id === second.lockChip?.id &&
    first.overBlade?.id === second.overBlade?.id &&
    first.assistBlade?.id === second.assistBlade?.id &&
    firstIsIntegrated === secondIsIntegrated &&
    (firstIsIntegrated || first.ratchet?.id === second.ratchet?.id)
  )
}

// Info pages live at #/part/<type>/<id>, so they can be linked and shared
function parseRoute(hash) {
  const part = hash.match(/^#\/part\/([a-z-]+)\/(.+)$/)
  if (part) {
    return { kind: 'part', type: part[1], id: decodeURIComponent(part[2]) }
  }
  const build = hash.match(/^#\/build\/(.+)$/)
  return build ? { kind: 'build', id: decodeURIComponent(build[1]) } : null
}

const BATTLE_TYPES = ['attack', 'defense', 'defence', 'stamina', 'balance']

// The catalog's own type is the battle type for regular blades; for other
// parts (and CX blades) the wiki details carry it.
function getBattleType(catalogPart, details) {
  return [catalogPart?.type, details?.type].find((type) =>
    BATTLE_TYPES.includes(type?.toLowerCase()),
  ) || ''
}

const PART_GROUP_TITLES = [
  'Blades',
  'Ratchets',
  'Bits',
  'Lock Chips',
  'Over Blades',
  'Assist Blades',
]

const BUILD_FIELD_BY_PART_TYPE = {
  blade: 'blade',
  ratchet: 'ratchet',
  bit: 'bit',
  'lock-chip': 'lockChip',
  'over-blade': 'overBlade',
  'assist-blade': 'assistBlade',
}

function getBuildRowId(build, index) {
  return build?.id || `${build?.createdAt || 'saved-build'}-${index}`
}

function getPartKey(part) {
  return `${part.type}:${part.id || part.name?.toLocaleLowerCase()}`
}

function buildUsesPart(build, part) {
  const buildPart = build?.[BUILD_FIELD_BY_PART_TYPE[part.type]]
  if (!buildPart || buildPart.integrated) return false
  return part.id
    ? buildPart.id === part.id
    : buildPart.name?.toLocaleLowerCase() === part.name?.toLocaleLowerCase()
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

function getBitAcronym(name) {
  return name
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
}

function formatBitName(name) {
  return `${name} (${getBitAcronym(name)})`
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
    // Close the phone keyboard once a choice is made
    if (window.matchMedia('(pointer: coarse)').matches) {
      controlRef.current?.querySelector('input')?.blur()
    }
  }

  const openOptions = () => {
    if (!isOpen && window.matchMedia('(pointer: coarse)').matches) {
      // On phones the keyboard covers the lower half of the screen, so move
      // the field to the top once it opens to keep the list visible.
      setTimeout(() => {
        controlRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
      }, 300)
    }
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
    } else if (
      event.key === 'Enter' &&
      isOpen &&
      filteredOptions[activeIndex]
    ) {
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

function PartImagePreview({ selectedPart, partType }) {
  const imageUrl = selectedPart?.imageUrl

  return (
    <div
      className={`part-image-preview part-image-preview-${partType}${
        imageUrl ? '' : ' is-empty'
      }`}
      aria-hidden="true"
    >
      {imageUrl ? (
        <img src={imageUrl} alt="" referrerPolicy="no-referrer" />
      ) : (
        <span className="part-image-add">
          <svg viewBox="0 0 24 24" focusable="false">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
      )}
    </div>
  )
}

function App() {
  const [selectedBeybladeId, setSelectedBeybladeId] = useState('')
  const [selectedRatchetId, setSelectedRatchetId] = useState('')
  const [selectedBitId, setSelectedBitId] = useState('')
  const [selectedLockChipId, setSelectedLockChipId] = useState('')
  const [selectedOverBladeId, setSelectedOverBladeId] = useState('')
  const [selectedAssistBladeId, setSelectedAssistBladeId] = useState('')
  const [naming, setNamingState] = useState(readNamingPreference)
  const setNaming = (value) => {
    setNamingState(value)
    try {
      window.localStorage.setItem(NAMING_STORAGE_KEY, value)
    } catch {
      // Naming still works for this visit if storage is unavailable.
    }
  }
  const [activeView, setActiveView] = useState('builds')
  const [isEditingCollection, setIsEditingCollection] = useState(false)
  const [selectedCollectionBuildIds, setSelectedCollectionBuildIds] = useState(
    [],
  )
  const [pendingDeleteBuildIds, setPendingDeleteBuildIds] = useState([])
  const [isEditingParts, setIsEditingParts] = useState(false)
  const [pendingRemovePart, setPendingRemovePart] = useState(null)
  const [editingBuildId, setEditingBuildId] = useState('')
  const removePartConfirmationRef = useRef(null)
  const [route, setRoute] = useState(() => parseRoute(window.location.hash))
  useEffect(() => {
    const syncRoute = () => {
      setRoute(parseRoute(window.location.hash))
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('popstate', syncRoute)
    return () => window.removeEventListener('popstate', syncRoute)
  }, [])
  const openPart = (type, id) => {
    window.history.pushState(
      { fromApp: true },
      '',
      `#/part/${type}/${encodeURIComponent(id)}`,
    )
    setRoute({ kind: 'part', type, id })
    window.scrollTo({ top: 0 })
  }
  const openBuild = (id) => {
    window.history.pushState(
      { fromApp: true },
      '',
      `#/build/${encodeURIComponent(id)}`,
    )
    setRoute({ kind: 'build', id })
    window.scrollTo({ top: 0 })
  }
  const leaveRoute = () => {
    if (!route) return
    window.history.pushState(
      null,
      '',
      window.location.pathname + window.location.search,
    )
    setRoute(null)
  }
  const goBackFromRoute = () => {
    if (window.history.state?.fromApp) {
      window.history.back()
      return
    }
    leaveRoute()
    window.scrollTo({ top: 0 })
  }
  // Part groups start collapsed on phones so the page isn't a long scroll.
  const [collapsedPartGroups, setCollapsedPartGroups] = useState(() =>
    window.matchMedia?.('(max-width: 600px)').matches
      ? PART_GROUP_TITLES
      : [],
  )
  const togglePartGroup = (title) =>
    setCollapsedPartGroups((titles) =>
      titles.includes(title)
        ? titles.filter((collapsed) => collapsed !== title)
        : [...titles, title],
    )
  useEffect(() => {
    if (!pendingRemovePart) return
    removePartConfirmationRef.current?.scrollIntoView({
      block: 'center',
      behavior: 'smooth',
    })
  }, [pendingRemovePart])
  const [collectionActionFeedback, setCollectionActionFeedback] = useState(null)
  const [buildQuery, setBuildQuery] = useState('')
  const [buildSystem, setBuildSystem] = useState('all')
  const [buildSort, setBuildSort] = useState('newest')
  const [collectionState, setCollectionState] = useState(() => {
    try {
      return { ...loadCollectionData(), error: '' }
    } catch {
      return {
        parts: [],
        builds: [],
        error: 'Tommy’s collection could not be loaded from this browser.',
      }
    }
  })
  const [collectionFeedback, setCollectionFeedback] = useState(null)
  useEffect(() => {
    const syncFromOtherTab = (event) => {
      if (event.key !== COLLECTION_DATA_STORAGE_KEY) return
      try {
        setCollectionState({ ...readCollectionData(), error: '' })
      } catch {
        // Keep showing the last good copy if another tab wrote bad data.
      }
    }

    window.addEventListener('storage', syncFromOtherTab)
    return () => window.removeEventListener('storage', syncFromOtherTab)
  }, [])
  const isAddingToCollection = activeView === 'add-parts'
  const alternateNaming = naming === 'takaraTomy' ? 'hasbro' : 'takaraTomy'
  const getName = (beyblade, company = naming) =>
    company === 'takaraTomy'
      ? beyblade.takaraTomyName || beyblade.name
      : beyblade.hasbroName || beyblade.takaraTomyName || beyblade.name
  const beybladeCatalog = [
    ...beyblades.filter((beyblade) => beyblade.system !== 'CX'),
    ...cxBlades,
  ]
  const allBeybladeCatalog = [...beyblades, ...cxBlades]
  const beybladeOptions = beybladeCatalog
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
  const lockChipOptions = lockChips
    .map((part) => ({
      value: part.id,
      label: part.name,
      searchText: part.name,
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
  const overBladeOptions = overBlades
    .map((part) => ({
      value: part.id,
      label: part.name,
      searchText: part.name,
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
  const assistBladeOptions = assistBlades
    .map((part) => ({
      value: part.id,
      label: part.name,
      searchText: part.name,
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
  const selectedBeyblade = allBeybladeCatalog.find(
    (beyblade) => beyblade.id === selectedBeybladeId,
  )
  const selectedRatchet = ratchets.find(
    (ratchet) => ratchet.id === selectedRatchetId,
  )
  const selectedBit = bits.find((bit) => bit.id === selectedBitId)
  const selectedLockChip = lockChips.find(
    (part) => part.id === selectedLockChipId,
  )
  const selectedOverBlade = overBlades.find(
    (part) => part.id === selectedOverBladeId,
  )
  const selectedAssistBlade = assistBlades.find(
    (part) => part.id === selectedAssistBladeId,
  )
  const isCustomLineBeyblade = selectedBeyblade?.system === 'CX'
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
      const lockChip = setup.lockChip
        ? lockChips.find((part) => part.name === setup.lockChip)
        : undefined
      const overBlade = setup.overBlade
        ? overBlades.find((part) => part.name === setup.overBlade)
        : undefined
      const assistBlade = setup.assistBlade
        ? assistBlades.find((part) => part.name === setup.assistBlade)
        : undefined

      return {
        id: setup.id || `default-${index}`,
        lockChip,
        overBlade,
        assistBlade,
        ratchet,
        bit,
        bitCode: setup.bit,
      }
    })
    .filter(
      (setup) =>
        setup.bit &&
        (hasIntegratedRatchet || setup.ratchet) &&
        (!isCustomLineBeyblade ||
          (setup.lockChip && setup.assistBlade)),
    )
  const getDefaultSetupPartsLabel = (setup) =>
    [
      setup.lockChip?.name,
      setup.overBlade?.name,
      setup.assistBlade?.name,
      setup.ratchet?.name,
      formatBitName(setup.bit.name),
    ]
      .filter(Boolean)
      .join(' + ')
  const showRatchetSelector = Boolean(
    (isAddingToCollection && ratchets.length > 0) ||
      (selectedBeyblade && !hasIntegratedRatchet),
  )
  const showBitSelector = Boolean(
    (isAddingToCollection && bits.length > 0) ||
      (selectedBeyblade && (hasIntegratedRatchet || selectedRatchet)),
  )
  const showLockChipSelector = isCustomLineBeyblade
  const showOverBladeSelector = isCustomLineBeyblade
  const showAssistBladeSelector = isCustomLineBeyblade
  const isPartsComplete =
    (!showRatchetSelector || Boolean(selectedRatchet)) &&
    (!showBitSelector || Boolean(selectedBit)) &&
    (!showLockChipSelector || Boolean(selectedLockChip)) &&
    (!showAssistBladeSelector || Boolean(selectedAssistBlade))
  const placeholderBeyblade = beyblades.find(
    (beyblade) => beyblade.id === 'wizardrod',
  )
  const placeholderRatchet = ratchets.find(
    (ratchet) => ratchet.id === '1-60',
  )
  const placeholderBit = bits.find((bit) => bit.id === 'bound-spike')
  const placeholderLockChip = lockChips.find((part) => part.imageUrl)
  const placeholderOverBlade = overBlades.find((part) => part.imageUrl)
  const placeholderAssistBlade = assistBlades.find((part) => part.imageUrl)
  const collectionRows = collectionState.builds
    .map((build, storageIndex) => ({ build, storageIndex }))
    .slice()
    .reverse()
    .filter(({ build }) => build?.userId === COLLECTION_USER_ID)
    .map(({ build, storageIndex }) => {
      const blade = allBeybladeCatalog.find(
        (item) => item.id === build.blade?.id,
      )
      const isIntegratedRatchet = Boolean(build.ratchet?.integrated)
      const ratchet = isIntegratedRatchet
        ? null
        : ratchets.find((item) => item.id === build.ratchet?.id)
      const bit = bits.find((item) => item.id === build.bit?.id)
      const lockChip = lockChips.find(
        (item) => item.id === build.lockChip?.id,
      )
      const overBlade = overBlades.find(
        (item) => item.id === build.overBlade?.id,
      )
      const assistBlade = assistBlades.find(
        (item) => item.id === build.assistBlade?.id,
      )

      return {
        id: getBuildRowId(build, storageIndex),
        storageIndex,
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
        lockChip,
        lockChipName: lockChip?.name || build.lockChip?.name || '',
        overBlade,
        overBladeName: overBlade?.name || build.overBlade?.name || '',
        assistBlade,
        assistBladeName:
          assistBlade?.name || build.assistBlade?.name || '',
        isIntegratedRatchet,
      }
    })
  const collectionInventory = {
    blades: ['blade', allBeybladeCatalog],
    ratchets: ['ratchet', ratchets],
    bits: ['bit', bits],
    lockChips: ['lock-chip', lockChips],
    overBlades: ['over-blade', overBlades],
    assistBlades: ['assist-blade', assistBlades],
  }
  Object.entries(collectionInventory).forEach(([key, [type, catalog]]) => {
    collectionInventory[key] = collectionState.parts
      .filter((part) => part.type === type && part.quantity > 0)
      .map((part) => {
        const catalogPart = catalog.find((item) => item.id === part.id)
        const name =
          type === 'blade' && catalogPart
            ? getName(catalogPart)
            : type === 'bit' && catalogPart
              ? formatBitName(catalogPart.name)
              : catalogPart?.name || part.name

        return {
          key: getPartKey(part),
          id: part.id,
          type,
          storedName: part.name,
          name,
          imageUrl: catalogPart?.imageUrl,
          count: part.quantity,
        }
      })
      .sort((first, second) => first.name.localeCompare(second.name))
  })
  const ownedPartIds = {
    blade: new Set(
      collectionState.parts
        .filter((part) => part.type === 'blade' && part.quantity > 0)
        .map((part) => part.id),
    ),
    ratchet: new Set(
      collectionState.parts
        .filter((part) => part.type === 'ratchet' && part.quantity > 0)
        .map((part) => part.id),
    ),
    bit: new Set(
      collectionState.parts
        .filter((part) => part.type === 'bit' && part.quantity > 0)
        .map((part) => part.id),
    ),
    'lock-chip': new Set(
      collectionState.parts
        .filter((part) => part.type === 'lock-chip' && part.quantity > 0)
        .map((part) => part.id),
    ),
    'over-blade': new Set(
      collectionState.parts
        .filter((part) => part.type === 'over-blade' && part.quantity > 0)
        .map((part) => part.id),
    ),
    'assist-blade': new Set(
      collectionState.parts
        .filter((part) => part.type === 'assist-blade' && part.quantity > 0)
        .map((part) => part.id),
    ),
  }
  const ownedBeybladeOptions = beybladeOptions.filter((option) =>
    ownedPartIds.blade.has(option.value),
  )
  const ownedRatchetOptions = ratchetOptions.filter((option) =>
    ownedPartIds.ratchet.has(option.value),
  )
  const ownedBitOptions = bitOptions.filter((option) =>
    ownedPartIds.bit.has(option.value),
  )
  const ownedLockChipOptions = lockChipOptions.filter((option) =>
    ownedPartIds['lock-chip'].has(option.value),
  )
  const ownedOverBladeOptions = overBladeOptions.filter((option) =>
    ownedPartIds['over-blade'].has(option.value),
  )
  const ownedAssistBladeOptions = assistBladeOptions.filter((option) =>
    ownedPartIds['assist-blade'].has(option.value),
  )
  const selectableBeybladeOptions = isAddingToCollection
    ? beybladeOptions
    : ownedBeybladeOptions
  const selectableRatchetOptions = isAddingToCollection
    ? ratchetOptions
    : ownedRatchetOptions
  const selectableBitOptions = isAddingToCollection ? bitOptions : ownedBitOptions
  const selectableLockChipOptions = isAddingToCollection
    ? lockChipOptions
    : ownedLockChipOptions
  const selectableOverBladeOptions = isAddingToCollection
    ? overBladeOptions
    : ownedOverBladeOptions
  const selectableAssistBladeOptions = isAddingToCollection
    ? assistBladeOptions
    : ownedAssistBladeOptions
  const normalizedBuildQuery = buildQuery.trim().toLocaleLowerCase()
  const visibleBuildRows = collectionRows
    .filter(
      (row) => buildSystem === 'all' || row.blade?.system === buildSystem,
    )
    .filter((row) => {
      if (!normalizedBuildQuery) return true
      const searchText = [
        row.bladeName,
        row.blade && getName(row.blade, 'takaraTomy'),
        row.blade && getName(row.blade, 'hasbro'),
        row.ratchetName,
        row.bitName,
        row.lockChipName,
        row.overBladeName,
        row.assistBladeName,
        getBattleType(row.blade, partDetails[`blade:${row.blade?.id}`]),
        row.blade?.system,
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase()
      return normalizedBuildQuery
        .split(/\s+/)
        .every((word) => searchText.includes(word))
    })
    .sort((first, second) => {
      if (buildSort === 'name') {
        return first.bladeName.localeCompare(second.bladeName)
      }
      if (buildSort === 'type') {
        const typeRank = (row) => {
          const rank = BUILD_TYPE_ORDER.indexOf(
            normalizeType(
              getBattleType(
                row.blade,
                partDetails[`blade:${row.blade?.id}`],
              ).toLowerCase(),
            ),
          )
          return rank === -1 ? BUILD_TYPE_ORDER.length : rank
        }
        return (
          typeRank(first) - typeRank(second) ||
          first.bladeName.localeCompare(second.bladeName)
        )
      }
      return 0
    })
  const isFilteringBuilds = Boolean(normalizedBuildQuery) || buildSystem !== 'all'
  const clearBuildFilters = () => {
    setBuildQuery('')
    setBuildSystem('all')
  }
  const allCollectionBuildsSelected =
    visibleBuildRows.length > 0 &&
    visibleBuildRows.every((row) =>
      selectedCollectionBuildIds.includes(row.id),
    )
  const buildSlots = [
    ...(isCustomLineBeyblade
      ? [
          {
            type: 'Lock Chip',
            placeholderImageUrl: placeholderLockChip?.imageUrl,
            name: selectedLockChip?.name || '',
            imageUrl: selectedLockChip?.imageUrl,
            isSelected: Boolean(selectedLockChip),
          },
        ]
      : []),
    {
      type: 'Blade',
      placeholderImageUrl: placeholderBeyblade.imageUrl,
      name: selectedBeyblade ? getName(selectedBeyblade) : '',
      imageUrl: selectedBeyblade?.imageUrl,
      isSelected: Boolean(selectedBeyblade),
    },
    ...(isCustomLineBeyblade
      ? [
          {
            type: 'Over Blade',
            placeholderImageUrl: placeholderOverBlade?.imageUrl,
            name: selectedOverBlade?.name || '',
            imageUrl: selectedOverBlade?.imageUrl,
            isSelected: Boolean(selectedOverBlade),
          },
          {
            type: 'Assist Blade',
            placeholderImageUrl: placeholderAssistBlade?.imageUrl,
            name: selectedAssistBlade?.name || '',
            imageUrl: selectedAssistBlade?.imageUrl,
            isSelected: Boolean(selectedAssistBlade),
          },
        ]
      : []),
    {
      type: 'Ratchet',
      placeholderImageUrl: placeholderRatchet.imageUrl,
      name: isAddingToCollection
        ? selectedRatchet?.name || ''
        : hasIntegratedRatchet
          ? 'Integrated'
          : selectedRatchet?.name || '',
      imageUrl: selectedRatchet?.imageUrl,
      isSelected: Boolean(
        selectedRatchet || (!isAddingToCollection && hasIntegratedRatchet),
      ),
    },
    {
      type: 'Bit',
      placeholderImageUrl: placeholderBit.imageUrl,
      name: selectedBit ? formatBitName(selectedBit.name) : '',
      imageUrl: selectedBit?.imageUrl,
      isSelected: Boolean(selectedBit),
    },
  ].filter((part) => {
    const isRatchet = part.type === 'Ratchet'
    return !isRatchet || isAddingToCollection || !hasIntegratedRatchet
  })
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
    selectedLockChip && {
      part: 'Lock Chip',
      name: selectedLockChip.name,
      sourceName: 'Beyblade Wiki',
      sourceUrl: selectedLockChip.sourceUrl,
      imagePageUrl: selectedLockChip.imagePageUrl,
      imageLicense: selectedLockChip.imageLicense || 'Unverified',
      imageLicenseUrl: selectedLockChip.imageLicenseUrl,
    },
    selectedOverBlade && {
      part: 'Over Blade',
      name: selectedOverBlade.name,
      sourceName: 'Beyblade Wiki',
      sourceUrl: selectedOverBlade.sourceUrl,
      imagePageUrl: selectedOverBlade.imagePageUrl,
      imageLicense: selectedOverBlade.imageLicense || 'Unverified',
      imageLicenseUrl: selectedOverBlade.imageLicenseUrl,
    },
    selectedAssistBlade && {
      part: 'Assist Blade',
      name: selectedAssistBlade.name,
      sourceName: 'Beyblade Wiki',
      sourceUrl: selectedAssistBlade.sourceUrl,
      imagePageUrl: selectedAssistBlade.imagePageUrl,
      imageLicense: selectedAssistBlade.imageLicense || 'Unverified',
      imageLicenseUrl: selectedAssistBlade.imageLicenseUrl,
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
          row.lockChip && {
            key: `${row.id}-lock-chip`,
            part: 'Lock Chip',
            name: row.lockChipName,
            sourceName: 'Beyblade Wiki',
            sourceUrl: row.lockChip.sourceUrl,
            imagePageUrl: row.lockChip.imagePageUrl,
            imageLicense: row.lockChip.imageLicense || 'Unverified',
            imageLicenseUrl: row.lockChip.imageLicenseUrl,
          },
          row.overBlade && {
            key: `${row.id}-over-blade`,
            part: 'Over Blade',
            name: row.overBladeName,
            sourceName: 'Beyblade Wiki',
            sourceUrl: row.overBlade.sourceUrl,
            imagePageUrl: row.overBlade.imagePageUrl,
            imageLicense: row.overBlade.imageLicense || 'Unverified',
            imageLicenseUrl: row.overBlade.imageLicenseUrl,
          },
          row.assistBlade && {
            key: `${row.id}-assist-blade`,
            part: 'Assist Blade',
            name: row.assistBladeName,
            sourceName: 'Beyblade Wiki',
            sourceUrl: row.assistBlade.sourceUrl,
            imagePageUrl: row.assistBlade.imagePageUrl,
            imageLicense: row.assistBlade.imageLicense || 'Unverified',
            imageLicenseUrl: row.assistBlade.imageLicenseUrl,
          },
        ])
        .filter(Boolean)
        .map((credit) => [
          credit.imagePageUrl || credit.sourceUrl || credit.key,
          credit,
        ]),
    ).values(),
  )
  const inventorySourceCredits = collectionState.parts.flatMap((part) => {
    const catalog =
      part.type === 'blade'
        ? allBeybladeCatalog
        : part.type === 'ratchet'
          ? ratchets
          : part.type === 'bit'
            ? bits
            : part.type === 'lock-chip'
              ? lockChips
              : part.type === 'over-blade'
                ? overBlades
                : assistBlades
    const catalogPart = catalog.find((item) => item.id === part.id)
    if (!catalogPart) return []

    return [
      {
        key: `${part.type}-${part.id}`,
        part:
          part.type === 'blade'
            ? 'Blade'
            : part.type === 'lock-chip'
              ? 'Lock Chip'
              : part.type === 'over-blade'
                ? 'Over Blade'
              : part.type === 'assist-blade'
                ? 'Assist Blade'
                : part.type,
        name:
          part.type === 'blade'
            ? getName(catalogPart)
            : part.type === 'bit'
              ? formatBitName(catalogPart.name)
              : catalogPart.name,
        sourceName:
          part.type === 'blade'
            ? catalogPart.sourceName || 'Source'
            : 'Beyblade Wiki',
        sourceUrl: catalogPart.sourceUrl,
        imagePageUrl: catalogPart.imagePageUrl,
        imageLicense: catalogPart.imageLicense || 'Unverified',
        imageLicenseUrl: catalogPart.imageLicenseUrl,
      },
    ]
  })
  const activeCredits =
    activeView === 'create-build'
      ? sourceCredits
      : Array.from(
          new Map(
            [...inventorySourceCredits, ...collectionSourceCredits].map(
              (credit) => [
                credit.imagePageUrl || credit.sourceUrl || credit.key,
                credit,
              ],
            ),
          ).values(),
        )
  const hasSelections = Boolean(
    selectedBeyblade ||
      selectedRatchet ||
      selectedBit ||
      selectedLockChip ||
      selectedOverBlade ||
      selectedAssistBlade,
  )
  const clearSelections = () => {
    setEditingBuildId('')
    setSelectedBeybladeId('')
    setSelectedRatchetId('')
    setSelectedBitId('')
    setSelectedLockChipId('')
    setSelectedOverBladeId('')
    setSelectedAssistBladeId('')
    setCollectionFeedback(null)
  }
  const clearPartSelections = () => {
    setSelectedRatchetId('')
    setSelectedBitId('')
    setSelectedLockChipId('')
    setSelectedOverBladeId('')
    setSelectedAssistBladeId('')
    setCollectionFeedback(null)
  }
  const addDefaultSetup = (setup) => {
    if (!setup) return

    if (
      !isAddingToCollection &&
      (!ownedPartIds.bit.has(setup.bit.id) ||
        (setup.ratchet && !ownedPartIds.ratchet.has(setup.ratchet.id)) ||
        (setup.lockChip &&
          !ownedPartIds['lock-chip'].has(setup.lockChip.id)) ||
        (setup.overBlade &&
          !ownedPartIds['over-blade'].has(setup.overBlade.id)) ||
        (setup.assistBlade &&
          !ownedPartIds['assist-blade'].has(setup.assistBlade.id)))
    ) {
      setCollectionFeedback({
        message: 'Add the stock parts to your collection before using this setup.',
        isError: true,
      })
      return
    }

    setSelectedRatchetId(setup.ratchet?.id || '')
    setSelectedBitId(setup.bit.id)
    setSelectedLockChipId(setup.lockChip?.id || '')
    setSelectedOverBladeId(setup.overBlade?.id || '')
    setSelectedAssistBladeId(setup.assistBlade?.id || '')
    setCollectionFeedback(null)
  }
  const hasAllSelectedPartsInCollection = Boolean(
    selectedBeyblade &&
      ownedPartIds.blade.has(selectedBeyblade.id) &&
      ownedPartIds.bit.has(selectedBit?.id) &&
      (hasIntegratedRatchet || ownedPartIds.ratchet.has(selectedRatchet?.id)) &&
      (!selectedLockChip ||
        ownedPartIds['lock-chip'].has(selectedLockChip.id)) &&
      (!selectedOverBlade ||
        ownedPartIds['over-blade'].has(selectedOverBlade.id)) &&
      (!selectedAssistBlade ||
        ownedPartIds['assist-blade'].has(selectedAssistBlade.id)),
  )
  const canSaveBuild = Boolean(isPartsComplete && hasAllSelectedPartsInCollection)
  const canSubmitSelection = isAddingToCollection
    ? Boolean(
        selectedBeyblade ||
          selectedRatchet ||
          selectedBit ||
          selectedLockChip ||
          selectedOverBlade ||
          selectedAssistBlade,
      )
    : canSaveBuild
  const saveBuildToCollection = (savedBuild) => {
    const data = readCollectionData()
    const builds = [...data.builds, savedBuild]
    writeCollectionData({ ...data, builds })
    setCollectionState({ ...data, builds, error: '' })
    setCollectionFeedback({
      message: `Saved to ${COLLECTION_USER_ID}’s builds on this device.`,
      isError: false,
    })
  }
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
      ...createBuildMeta(),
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
      ...(selectedLockChip && {
        lockChip: {
          id: selectedLockChip.id,
          name: selectedLockChip.name,
        },
      }),
      ...(selectedOverBlade && {
        overBlade: {
          id: selectedOverBlade.id,
          name: selectedOverBlade.name,
        },
      }),
      ...(selectedAssistBlade && {
        assistBlade: {
          id: selectedAssistBlade.id,
          name: selectedAssistBlade.name,
        },
      }),
    }

    try {
      const data = readCollectionData()
      const { builds } = data
      setCollectionState({ ...data, error: '' })
      if (
        builds.some(
          (build, index) =>
            build?.userId === COLLECTION_USER_ID &&
            getBuildRowId(build, index) !== editingBuildId &&
            isSameBuild(build, savedBuild),
        )
      ) {
        setCollectionFeedback({
          message: 'You already have this build in your collection.',
          isError: true,
        })
        return
      }

      if (editingBuildId) {
        const editIndex = builds.findIndex(
          (build, index) => getBuildRowId(build, index) === editingBuildId,
        )
        if (editIndex === -1) {
          setCollectionFeedback({
            message: 'This build no longer exists. Save it as a new build instead.',
            isError: true,
          })
          setEditingBuildId('')
          return
        }

        const original = builds[editIndex]
        const updatedBuilds = [...builds]
        updatedBuilds[editIndex] = {
          ...savedBuild,
          id: original.id || savedBuild.id,
          userId: original.userId || savedBuild.userId,
          createdAt: original.createdAt || savedBuild.createdAt,
        }
        const updatedData = { ...data, builds: updatedBuilds }
        writeCollectionData(updatedData)
        setCollectionState({ ...updatedData, error: '' })
        clearSelections()
        setActiveView('builds')
        setCollectionActionFeedback({
          message: `Saved changes to ${getName(selectedBeyblade)}.`,
          isError: false,
        })
        window.scrollTo({ top: 0 })
        return
      }

      saveBuildToCollection(savedBuild)
    } catch {
      setCollectionFeedback({
        message:
          'Could not save this build. Browser storage may be unavailable or full.',
        isError: true,
      })
    }
  }
  const leaveCollectionEditMode = () => {
    setIsEditingCollection(false)
    setSelectedCollectionBuildIds([])
    setPendingDeleteBuildIds([])
    setIsEditingParts(false)
    setPendingRemovePart(null)
  }
  const toggleCollectionEditMode = () => {
    if (isEditingCollection) {
      leaveCollectionEditMode()
      return
    }

    leaveCollectionEditMode()
    setIsEditingCollection(true)
    setSelectedCollectionBuildIds([])
    setPendingDeleteBuildIds([])
    setCollectionActionFeedback(null)
  }
  const togglePartsEditMode = () => {
    const wasEditing = isEditingParts
    leaveCollectionEditMode()
    setIsEditingParts(!wasEditing)
    setCollectionActionFeedback(null)
  }
  const startEditingBuild = (row) => {
    const build = collectionState.builds[row.storageIndex]
    if (!build) return

    leaveCollectionEditMode()
    setCollectionActionFeedback(null)
    setCollectionFeedback(null)
    setSelectedBeybladeId(build.blade?.id || '')
    setSelectedRatchetId(build.ratchet?.integrated ? '' : build.ratchet?.id || '')
    setSelectedBitId(build.bit?.id || '')
    setSelectedLockChipId(build.lockChip?.id || '')
    setSelectedOverBladeId(build.overBlade?.id || '')
    setSelectedAssistBladeId(build.assistBlade?.id || '')
    setEditingBuildId(row.id)
    setActiveView('create-build')
    window.scrollTo({ top: 0 })
  }
  const cancelEditingBuild = () => {
    clearSelections()
    setActiveView('builds')
  }
  const getBuildsUsingPart = (part) =>
    collectionRows.filter((row) =>
      buildUsesPart(collectionState.builds[row.storageIndex], part),
    )
  const changePartQuantity = (inventoryPart, change) => {
    const part = {
      type: inventoryPart.type,
      id: inventoryPart.id,
      name: inventoryPart.storedName,
    }
    setCollectionActionFeedback(null)

    if (change < 0 && inventoryPart.count <= 1) {
      setPendingRemovePart({
        ...part,
        key: inventoryPart.key,
        displayName: inventoryPart.name,
        buildNames: getBuildsUsingPart(part).map((row) => row.bladeName),
      })
      return
    }

    try {
      const currentData = readCollectionData()
      const parts = currentData.parts.map((storedPart) =>
        getPartKey(storedPart) === inventoryPart.key
          ? {
              ...storedPart,
              quantity: Math.max(1, storedPart.quantity + change),
            }
          : storedPart,
      )
      const data = { ...currentData, parts }
      writeCollectionData(data)
      setCollectionState({ ...data, error: '' })
    } catch {
      setCollectionActionFeedback({
        message: 'Could not update this part. Browser storage may be unavailable.',
        isError: true,
        scope: 'parts',
      })
    }
  }
  const removePendingPart = () => {
    if (!pendingRemovePart) return

    try {
      const currentData = readCollectionData()
      const parts = currentData.parts.filter(
        (storedPart) => getPartKey(storedPart) !== pendingRemovePart.key,
      )
      const builds = currentData.builds.filter(
        (build) => !buildUsesPart(build, pendingRemovePart),
      )
      const removedBuildCount = currentData.builds.length - builds.length
      const data = { ...currentData, parts, builds }
      writeCollectionData(data)
      setCollectionState({ ...data, error: '' })
      setCollectionActionFeedback({
        message: `Removed ${pendingRemovePart.displayName}${
          removedBuildCount
            ? ` and ${removedBuildCount} ${
                removedBuildCount === 1 ? 'build' : 'builds'
              } that used it`
            : ''
        }.`,
        isError: false,
        scope: 'parts',
      })
    } catch {
      setCollectionActionFeedback({
        message: 'Could not remove this part. Browser storage may be unavailable.',
        isError: true,
        scope: 'parts',
      })
    }
    setPendingRemovePart(null)
  }
  const toggleCollectionBuildSelection = (buildId) => {
    setSelectedCollectionBuildIds((selectedIds) =>
      selectedIds.includes(buildId)
        ? selectedIds.filter((selectedId) => selectedId !== buildId)
        : [...selectedIds, buildId],
    )
    setCollectionActionFeedback(null)
  }
  const toggleAllCollectionBuilds = () => {
    const visibleIds = visibleBuildRows.map((row) => row.id)
    setSelectedCollectionBuildIds((selectedIds) =>
      allCollectionBuildsSelected
        ? selectedIds.filter((id) => !visibleIds.includes(id))
        : [...new Set([...selectedIds, ...visibleIds])],
    )
    setCollectionActionFeedback(null)
  }
  const deleteSelectedCollectionBuilds = () => {
    const selectedRows = collectionRows.filter((row) =>
      pendingDeleteBuildIds.includes(row.id),
    )
    if (selectedRows.length === 0) {
      setCollectionActionFeedback({
        message: 'The selected builds could not be found in My builds.',
        isError: true,
      })
      setPendingDeleteBuildIds([])
      return
    }

    const selectedIds = new Set(selectedRows.map((row) => row.id))

    try {
      const currentData = readCollectionData()
      const builds = currentData.builds.filter(
        (build, index) => !selectedIds.has(getBuildRowId(build, index)),
      )
      const data = { ...currentData, builds }
      writeCollectionData(data)
      setCollectionState({ ...data, error: '' })
      setCollectionActionFeedback({
        message: `Deleted ${selectedRows.length} ${
          selectedRows.length === 1 ? 'build' : 'builds'
        } from My builds.`,
        isError: false,
      })
      leaveCollectionEditMode()
    } catch {
      setCollectionActionFeedback({
        message:
          'Could not delete these builds. Browser storage may be unavailable.',
        isError: true,
      })
    }
  }
  const addSelectedPartsToCollection = () => {
    if (
      collectionState.error ||
      (!selectedBeyblade &&
        !selectedRatchet &&
        !selectedBit &&
        !selectedLockChip &&
        !selectedOverBlade &&
        !selectedAssistBlade)
    ) {
      return
    }

    const selectedParts = [
      selectedBeyblade && {
        type: 'blade',
        id: selectedBeyblade.id,
        name: getName(selectedBeyblade),
      },
      selectedRatchet && {
        type: 'ratchet',
        id: selectedRatchet.id,
        name: selectedRatchet.name,
      },
      selectedBit && {
        type: 'bit',
        id: selectedBit.id,
        name: selectedBit.name,
      },
      selectedLockChip && {
        type: 'lock-chip',
        id: selectedLockChip.id,
        name: selectedLockChip.name,
      },
      selectedOverBlade && {
        type: 'over-blade',
        id: selectedOverBlade.id,
        name: selectedOverBlade.name,
      },
      selectedAssistBlade && {
        type: 'assist-blade',
        id: selectedAssistBlade.id,
        name: selectedAssistBlade.name,
      },
    ].filter(Boolean)

    try {
      const currentData = readCollectionData()
      const parts = addPartsToInventory(currentData.parts, selectedParts)
      const data = { ...currentData, parts }
      writeCollectionData(data)
      setCollectionState({ ...data, error: '' })
      clearSelections()
      setCollectionFeedback({
        message: `Added ${selectedParts
          .map((part) => part.name)
          .join(' · ')} to your collection.`,
        isError: false,
      })
    } catch {
      setCollectionFeedback({
        message:
          'Could not add these parts. Browser storage may be unavailable or full.',
        isError: true,
      })
    }
  }

  const partCatalogs = {
    blade: allBeybladeCatalog,
    ratchet: ratchets,
    bit: bits,
    'lock-chip': lockChips,
    'over-blade': overBlades,
    'assist-blade': assistBlades,
  }
  const getPartDisplayName = (type, part) =>
    type === 'blade'
      ? getName(part)
      : type === 'bit'
        ? formatBitName(part.name)
        : part.name
  const getSetupLabel = (setup) =>
    [
      setup.lockChip,
      setup.overBlade,
      setup.assistBlade,
      setup.ratchet,
      setup.bitName && (setup.bit ? `${setup.bitName} (${setup.bit})` : setup.bitName),
    ]
      .filter(Boolean)
      .join(' · ')
  const getBladeSetups = (blade) =>
    blade.defaultSetups?.length
      ? blade.defaultSetups
      : blade.defaultBitName
        ? [
            {
              ratchet: blade.defaultRatchet,
              bitName: blade.defaultBitName,
              bit: blade.defaultBit,
            },
          ]
        : []
  const SETUP_FIELD_BY_PART_TYPE = {
    ratchet: 'ratchet',
    bit: 'bitName',
    'lock-chip': 'lockChip',
    'over-blade': 'overBlade',
    'assist-blade': 'assistBlade',
  }
  const routePart =
    route?.kind === 'part'
      ? partCatalogs[route.type]?.find((part) => part.id === route.id)
      : null
  const routePartPage = routePart && (() => {
    const type = route.type
    const details = partDetails[`${type}:${routePart.id}`]
    const ownedCount = collectionState.parts
      .filter(
        (part) => part.type === type && part.id === routePart.id,
      )
      .reduce((total, part) => total + part.quantity, 0)
    const builds = collectionRows
      .filter((row) =>
        buildUsesPart(collectionState.builds[row.storageIndex], {
          type,
          id: routePart.id,
        }),
      )
      .map((row) => ({
        id: row.id,
        label: [
          row.bladeName,
          row.lockChipName,
          row.overBladeName,
          row.assistBladeName,
          row.ratchetName,
          row.bitName,
        ]
          .filter(Boolean)
          .join(' · '),
      }))
    const setupField = SETUP_FIELD_BY_PART_TYPE[type]
    const stockBlades = setupField
      ? beybladeCatalog
          .filter((blade) =>
            getBladeSetups(blade).some(
              (setup) => setup[setupField] === routePart.name,
            ),
          )
          .map((blade) => ({ id: blade.id, name: getName(blade) }))
          .sort((first, second) => first.name.localeCompare(second.name))
      : []
    const battleType = getBattleType(routePart, details)

    return (
      <PartDetail
        partType={type}
        name={getPartDisplayName(type, routePart)}
        altName={type === 'blade' ? getName(routePart, alternateNaming) : ''}
        imageUrl={routePart.imageUrl}
        system={type === 'blade' ? routePart.system : ''}
        typeTag={battleType ? <TypeTag type={battleType} /> : null}
        details={details}
        ownedCount={ownedCount}
        builds={builds}
        stockCombos={
          type === 'blade'
            ? [...new Set(getBladeSetups(routePart).map(getSetupLabel))]
            : []
        }
        stockBlades={stockBlades}
        onBack={goBackFromRoute}
        onOpenPart={openPart}
        onOpenBuild={openBuild}
      />
    )
  })()

  const routeBuildRow =
    route?.kind === 'build'
      ? collectionRows.find((row) => row.id === route.id)
      : null
  const routeBuildPage = routeBuildRow && (() => {
    const row = routeBuildRow
    const partEntries = [
      ['blade', row.blade, row.bladeName],
      ['lock-chip', row.lockChip, row.lockChipName],
      ['over-blade', row.overBlade, row.overBladeName],
      ['assist-blade', row.assistBlade, row.assistBladeName],
      ['ratchet', row.ratchet, row.ratchetName],
      ['bit', row.bit, row.bitName],
    ].filter(([, part, name]) => part || name)
    const kindLabels = {
      blade: row.blade?.system === 'CX' ? 'Main Blade' : 'Blade',
      'lock-chip': 'Lock Chip',
      'over-blade': 'Over Blade',
      'assist-blade': 'Assist Blade',
      ratchet: 'Ratchet',
      bit: 'Bit',
    }
    const parts = partEntries.map(([type, part, name]) => {
      const details = part ? partDetails[`${type}:${part.id}`] : undefined
      const battleType = getBattleType(part, details)
      return {
        type,
        id: part?.id || name,
        name,
        kindLabel: kindLabels[type],
        imageUrl: part?.imageUrl,
        weight: details?.weight,
        stats: details?.stats,
        battleType,
        canOpen: Boolean(part),
      }
    })
    const bladeDetails = row.blade
      ? partDetails[`blade:${row.blade.id}`]
      : undefined

    return (
      <BuildDetail
        title={row.bladeName}
        comboLabel={[
          row.lockChipName,
          row.overBladeName,
          row.assistBladeName,
          row.ratchetName,
          row.bitName,
        ]
          .filter(Boolean)
          .join(' · ')}
        system={row.blade?.system}
        typeTag={
          getBattleType(row.blade, bladeDetails) ? (
            <TypeTag type={getBattleType(row.blade, bladeDetails)} />
          ) : null
        }
        spinDirection={bladeDetails?.spinDirection}
        parts={parts}
        onBack={goBackFromRoute}
        onOpenPart={openPart}
        onEdit={() => {
          leaveRoute()
          startEditingBuild(row)
        }}
      />
    )
  })()

  return (
    <main className="app-shell">
      <header className="site-header">
        <a
          className="wordmark"
          href={import.meta.env.BASE_URL}
          aria-label="MYBEYS home"
        >
          <img className="wordmark-logo" src={logoWhite} alt="MYBEYS" />
        </a>
        <nav
          className="primary-navigation"
          aria-label="Main navigation"
        >
          <button
            type="button"
            aria-current={
              activeView === 'builds' || activeView === 'add-parts'
                ? 'page'
                : undefined
            }
            onClick={() => {
              leaveRoute()
              if (editingBuildId) clearSelections()
              leaveCollectionEditMode()
              setCollectionActionFeedback(null)
              setActiveView('builds')
            }}
          >
            My collection
          </button>
          <button
            type="button"
            aria-current={activeView === 'create-build' ? 'page' : undefined}
            onClick={() => {
              leaveRoute()
              if (activeView !== 'create-build' || editingBuildId) {
                clearSelections()
              }
              leaveCollectionEditMode()
              setActiveView('create-build')
              setCollectionActionFeedback(null)
              setCollectionFeedback(null)
            }}
          >
            Create build
          </button>
        </nav>
        <div className="header-controls">
          <div
            className="naming-switch"
            role="group"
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

      {route ? (
        routePartPage || routeBuildPage || (
          <section className="part-detail">
            <h1>{route.kind === 'build' ? 'Build not found' : 'Part not found'}</h1>
            <p>
              {route.kind === 'build'
                ? 'This build isn’t in your collection on this device.'
                : 'This part isn’t in the catalog.'}
            </p>
            <button className="part-detail-back" type="button" onClick={goBackFromRoute}>
              Back
            </button>
          </section>
        )
      ) : activeView === 'create-build' || activeView === 'add-parts' ? (
        <>
      <section
        className={`beyblade-picker ${
          selectedBeyblade ? 'has-selection' : 'is-guiding'
        }`}
        aria-labelledby="picker-title"
      >
        <div className="picker-heading">
          <h1 id="picker-title">
            {isAddingToCollection
              ? 'Add to your collection.'
              : editingBuildId
                ? 'Edit build.'
                : 'Create a build.'}
          </h1>
          {editingBuildId ? (
            <button
              className="clear-selections-button"
              type="button"
              onClick={cancelEditingBuild}
            >
              Cancel
            </button>
          ) : selectedBeyblade && (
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

        {selectableBeybladeOptions.length > 0 ? (
          <div className="selector-field">
            <label htmlFor="beyblade-select">
              {isAddingToCollection
                ? 'Select a Beyblade'
                : 'Select a Beyblade from your collection!'}
            </label>
            <SearchableSelect
              id="beyblade-select"
              label={
                isAddingToCollection
                  ? 'Select a Beyblade'
                  : 'Select a Beyblade from your collection!'
              }
              options={selectableBeybladeOptions}
              value={selectedBeybladeId}
              placeholder="Search..."
              onChange={(value) => {
                setSelectedBeybladeId(value)
                setSelectedRatchetId('')
                setSelectedBitId('')
                setSelectedLockChipId('')
                setSelectedOverBladeId('')
                setSelectedAssistBladeId('')
                setCollectionFeedback(null)
              }}
            />
          </div>
        ) : (
          <div className="collection-empty">
            Add a Beyblade to your collection before creating a build.
            <button
              className="collection-inline-link"
              type="button"
              onClick={() => {
                clearSelections()
                leaveCollectionEditMode()
                setCollectionActionFeedback(null)
                setActiveView('add-parts')
              }}
            >
            Add to collection
            </button>
          </div>
        )}

        {selectedBeyblade && (
          <article className="beyblade-details" aria-live="polite">
            <div className="details-heading">
              <div>
                <p className="eyebrow">
                  {isCustomLineBeyblade ? 'SELECTED BLADE' : 'SELECTED BEYBLADE'}
                </p>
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
            {defaultSetups.length > 0 && (
              <div
                className="default-setup-options"
                role="group"
                aria-label="Quick add a stock combo"
              >
                <p className="default-setup-heading eyebrow">
                  Quick add a stock combo
                </p>
                {defaultSetups.map((setup) => {
                  const setupLabel = getDefaultSetupPartsLabel(setup)
                  const isSelectedSetup =
                    selectedRatchet?.id === setup.ratchet?.id &&
                    selectedBit?.id === setup.bit.id &&
                    selectedLockChip?.id === setup.lockChip?.id &&
                    selectedOverBlade?.id === setup.overBlade?.id &&
                    selectedAssistBlade?.id === setup.assistBlade?.id

                  return (
                    <button
                      className="default-setup-option"
                      type="button"
                      key={setup.id}
                      aria-pressed={isSelectedSetup}
                      aria-label={`Quick add stock combo ${setupLabel}`}
                      onClick={() => addDefaultSetup(setup)}
                      title={`Quick add ${setupLabel}`}
                    >
                      {setupLabel}
                    </button>
                  )
                })}
              </div>
            )}
          </article>
        )}
      </section>

      {(showRatchetSelector ||
        showBitSelector ||
        showLockChipSelector ||
        showOverBladeSelector ||
        showAssistBladeSelector) && (
        <section
          className={`beyblade-picker parts-picker ${
            isAddingToCollection
              ? ''
              : isPartsComplete
                ? 'has-selection'
                : 'is-guiding'
          }`}
          aria-labelledby="parts-picker-title"
        >
          <div className="parts-picker-header">
            <h2 id="parts-picker-title" className="eyebrow">
              Select parts
            </h2>
            {(selectedRatchet ||
              selectedBit ||
              selectedLockChip ||
              selectedOverBlade ||
              selectedAssistBlade) && (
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
              [
                showRatchetSelector,
                showBitSelector,
                showLockChipSelector,
                showOverBladeSelector,
                showAssistBladeSelector,
              ].filter(Boolean).length > 1
                ? ''
                : 'part-selectors-single'
            }`}
          >
            {showRatchetSelector && (
              <div className="part-selector">
                <div className="selector-field">
                  <label htmlFor="ratchet-select">Ratchet</label>
                  <SearchableSelect
                    id="ratchet-select"
                    label="Ratchet"
                    options={selectableRatchetOptions}
                    value={selectedRatchetId}
                    placeholder="Search..."
                    onChange={(value) => {
                      setSelectedRatchetId(value)
                      setCollectionFeedback(null)
                    }}
                  />
                </div>
                <PartImagePreview
                  selectedPart={selectedRatchet}
                  partType="ratchet"
                />
              </div>
            )}
            {showBitSelector && (
              <div className="part-selector">
                <div className="selector-field">
                  <label htmlFor="bit-select">Bit</label>
                  <SearchableSelect
                    id="bit-select"
                    label="Bit"
                    options={selectableBitOptions}
                    value={selectedBitId}
                    placeholder="Search..."
                    onChange={(value) => {
                      setSelectedBitId(value)
                      setCollectionFeedback(null)
                    }}
                  />
                </div>
                <PartImagePreview
                  selectedPart={selectedBit}
                  partType="bit"
                />
              </div>
            )}
            {showLockChipSelector && (
              <div className="part-selector">
                <div className="selector-field">
                  <label htmlFor="lock-chip-select">Lock Chip</label>
                  <SearchableSelect
                    id="lock-chip-select"
                    label="Lock Chip"
                    options={selectableLockChipOptions}
                    value={selectedLockChipId}
                    placeholder="Search..."
                    onChange={(value) => {
                      setSelectedLockChipId(value)
                      setCollectionFeedback(null)
                    }}
                  />
                </div>
                <PartImagePreview
                  selectedPart={selectedLockChip}
                  partType="lock-chip"
                />
              </div>
            )}
            {showOverBladeSelector && (
              <div className="part-selector">
                <div className="selector-field">
                  <label htmlFor="over-blade-select">Over Blade</label>
                  <SearchableSelect
                    id="over-blade-select"
                    label="Over Blade"
                    options={selectableOverBladeOptions}
                    value={selectedOverBladeId}
                    placeholder="Search..."
                    onChange={(value) => {
                      setSelectedOverBladeId(value)
                      setCollectionFeedback(null)
                    }}
                  />
                </div>
                <PartImagePreview
                  selectedPart={selectedOverBlade}
                  partType="over-blade"
                />
              </div>
            )}
            {showAssistBladeSelector && (
              <div className="part-selector">
                <div className="selector-field">
                  <label htmlFor="assist-blade-select">
                    Assist Blade
                  </label>
                  <SearchableSelect
                    id="assist-blade-select"
                    label="Assist Blade"
                    options={selectableAssistBladeOptions}
                    value={selectedAssistBladeId}
                    placeholder="Search..."
                    onChange={(value) => {
                      setSelectedAssistBladeId(value)
                      setCollectionFeedback(null)
                    }}
                  />
                </div>
                <PartImagePreview
                  selectedPart={selectedAssistBlade}
                  partType="assist-blade"
                />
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
            {isAddingToCollection ? 'Selected build' : 'Current build'}
          </h2>
          {hasSelections && (
            <div className="build-summary-actions">
              <button
                className="clear-selections-button"
                type="button"
                aria-label="Clear all selections"
                onClick={clearSelections}
              >
                Clear
              </button>
            </div>
          )}
        </div>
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
                    className={`part-image${
                      part.type === 'Bit' ? ' part-image-bit' : ''
                    }`}
                    src={part.imageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                  />
                ) : part.placeholderImageUrl && !part.isSelected ? (
                  <img
                    className={`part-image part-image-placeholder${
                      part.type === 'Bit' ? ' part-image-bit' : ''
                    }`}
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
        {!isAddingToCollection &&
          isPartsComplete &&
          selectedBeyblade &&
          !hasAllSelectedPartsInCollection && (
          <p className="collection-feedback is-error" role="status">
            Add the required parts to your collection before saving this build.
          </p>
          )}
        <button
          className="save-build-button"
          type="button"
          disabled={!canSubmitSelection || Boolean(collectionState.error)}
          title={
            collectionState.error
              ? 'Collection storage is unavailable.'
              : canSubmitSelection
                ? isAddingToCollection
                  ? 'Add the selected parts to your collection.'
                  : `Save this build to ${COLLECTION_USER_ID}’s builds on this device.`
                : isAddingToCollection
                  ? 'Select at least one part to add to your collection.'
                  : 'Select an owned Beyblade and its required parts to save this build.'
          }
          onClick={
            isAddingToCollection ? addSelectedPartsToCollection : saveBuild
          }
        >
          <span>
            {isAddingToCollection
              ? 'Add to collection'
              : editingBuildId
                ? 'Save changes'
                : 'Save build'}
          </span>
          <span className="save-build-arrow" aria-hidden="true">
            →
          </span>
        </button>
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
      </section>
        </>
      ) : (
        <section
          className="collection-page"
          aria-labelledby="collection-title"
        >
          <div className="collection-page-header">
            <div>
              <h1 id="collection-title">My collection</h1>
              <p className="collection-page-description">
                {collectionRows.length}{' '}
                {collectionRows.length === 1 ? 'build' : 'builds'} ·{' '}
                {collectionState.parts.reduce(
                  (total, part) => total + part.quantity,
                  0,
                )}{' '}
                parts
              </p>
            </div>
            <div className="collection-page-actions">
              <button
                className="collection-add-button"
                type="button"
                onClick={() => {
                  clearSelections()
                  setActiveView('add-parts')
                }}
              >
                Add to collection
              </button>
              <button
                className="collection-new-build-button"
                type="button"
                onClick={() => {
                  clearSelections()
                  leaveCollectionEditMode()
                  setCollectionActionFeedback(null)
                  setActiveView('create-build')
                }}
              >
                Create build
              </button>
            </div>
          </div>
          {collectionActionFeedback &&
            collectionActionFeedback.scope !== 'parts' && (
            <p
              className={`collection-action-feedback${
                collectionActionFeedback.isError ? ' is-error' : ''
              }`}
              role="status"
            >
              {collectionActionFeedback.message}
            </p>
          )}
          <section
            className="collection-builds-section"
            aria-labelledby="collection-builds-title"
          >
          {!collectionState.error && (
            <div className="collection-section-heading">
              <h2 id="collection-builds-title">My builds</h2>
              {collectionRows.length > 0 && (
                <button
                  className="collection-edit-toggle"
                  type="button"
                  aria-pressed={isEditingCollection}
                  aria-label={isEditingCollection ? 'Done editing builds' : 'Edit builds'}
                  onClick={toggleCollectionEditMode}
                >
                  {isEditingCollection ? 'Done' : 'Edit'}
                </button>
              )}
            </div>
          )}
          {!collectionState.error && collectionRows.length > 0 && (
            <div className="build-toolbar">
              <input
                className="build-search"
                type="search"
                placeholder="Search builds..."
                aria-label="Search builds"
                value={buildQuery}
                onChange={(event) => setBuildQuery(event.target.value)}
              />
              <div className="build-toolbar-row">
                <div
                  className="build-system-filter"
                  role="group"
                  aria-label="Filter builds by system"
                >
                  {['all', ...BUILD_SYSTEMS].map((system) => (
                    <button
                      key={system}
                      type="button"
                      data-system={system}
                      aria-pressed={buildSystem === system}
                      onClick={() => setBuildSystem(system)}
                    >
                      {system === 'all' ? 'All' : system}
                    </button>
                  ))}
                </div>
                <label className="build-sort">
                  <span>Sort</span>
                  <select
                    aria-label="Sort builds"
                    value={buildSort}
                    onChange={(event) => setBuildSort(event.target.value)}
                  >
                    <option value="newest">Newest</option>
                    <option value="name">Name A–Z</option>
                    <option value="type">Type</option>
                  </select>
                </label>
              </div>
              {isFilteringBuilds && (
                <p className="build-results" role="status">
                  Showing {visibleBuildRows.length} of {collectionRows.length}
                  <button type="button" onClick={clearBuildFilters}>
                    Clear filters
                  </button>
                </p>
              )}
            </div>
          )}
          <div className="collection-builds-table-container">
            {collectionState.error ? (
              <p className="collection-empty is-error">{collectionState.error}</p>
            ) : collectionRows.length === 0 ? (
              <p className="collection-empty">
                No builds saved yet. Create a build from your collection parts.
              </p>
            ) : visibleBuildRows.length === 0 ? (
              <p className="collection-empty">
                No builds match your search.{' '}
                <button
                  className="collection-inline-link"
                  type="button"
                  onClick={clearBuildFilters}
                >
                  Clear filters
                </button>
              </p>
            ) : (
              <>
              {isEditingCollection && (
                <>
                  {pendingDeleteBuildIds.length > 0 ? (
                    <div
                      className="collection-delete-confirmation"
                      role="group"
                      aria-labelledby="collection-delete-title"
                      aria-describedby="collection-delete-description"
                    >
                      <div>
                        <h2 id="collection-delete-title">
                          Delete {pendingDeleteBuildIds.length} selected{' '}
                          {pendingDeleteBuildIds.length === 1
                            ? 'build'
                            : 'builds'}
                          ?
                        </h2>
                        <p id="collection-delete-description">
                          This can’t be undone.
                        </p>
                      </div>
                      <div className="collection-delete-actions">
                        <button
                          className="collection-cancel-delete"
                          type="button"
                          onClick={() => setPendingDeleteBuildIds([])}
                        >
                          Cancel
                        </button>
                        <button
                          className="collection-confirm-delete"
                          type="button"
                          onClick={deleteSelectedCollectionBuilds}
                        >
                          Delete builds
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="collection-edit-toolbar">
                      <span>
                        {selectedCollectionBuildIds.length} selected
                      </span>
                      <div className="collection-edit-actions">
                        <button
                          className="collection-select-all"
                          type="button"
                          onClick={toggleAllCollectionBuilds}
                        >
                          {allCollectionBuildsSelected
                            ? 'Deselect all'
                            : 'Select all'}
                        </button>
                        <button
                          className="collection-delete-selected"
                          type="button"
                          disabled={selectedCollectionBuildIds.length === 0}
                          onClick={() => {
                            setPendingDeleteBuildIds(
                              selectedCollectionBuildIds,
                            )
                            setCollectionActionFeedback(null)
                          }}
                        >
                          Delete selected
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
              <div className="collection-table-scroll">
                <table className="collection-table">
                  <thead>
                    <tr>
                      <th scope="col">Build</th>
                      <th scope="col">Parts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleBuildRows.map((row) => {
                      const isSelected = selectedCollectionBuildIds.includes(
                        row.id,
                      )

                      return (
                        <tr
                          key={row.id}
                          className={[
                            isSelected && 'collection-row-selected',
                            isEditingCollection &&
                              pendingDeleteBuildIds.length === 0 &&
                              'collection-row-editable',
                            !isEditingCollection && 'collection-row-openable',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          aria-selected={
                            isEditingCollection ? isSelected : undefined
                          }
                          onClick={
                            isEditingCollection
                              ? pendingDeleteBuildIds.length === 0
                                ? () => toggleCollectionBuildSelection(row.id)
                                : undefined
                              : () => openBuild(row.id)
                          }
                        >
                          <td className="collection-build-name">
                            {isEditingCollection && (
                              <label
                                className="collection-build-select"
                                onClick={(event) => event.stopPropagation()}
                              >
                                <input
                                  className="collection-row-checkbox"
                                  type="checkbox"
                                  checked={isSelected}
                                  disabled={pendingDeleteBuildIds.length > 0}
                                  aria-label={`Select ${row.bladeName} build`}
                                  onChange={() =>
                                    toggleCollectionBuildSelection(row.id)
                                  }
                                />
                                <span>
                                  {[
                                    row.bladeName,
                                    row.lockChipName,
                                    row.overBladeName,
                                    row.assistBladeName,
                                    row.ratchetName,
                                    row.bitName,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                              </label>
                            )}
                            {!isEditingCollection && (
                              <button
                                className="collection-build-open"
                                type="button"
                                aria-label={`Open ${row.bladeName} build`}
                              >
                                {(() => {
                                  const label = [
                                    row.bladeName,
                                    row.lockChipName,
                                    row.overBladeName,
                                    row.assistBladeName,
                                    row.ratchetName,
                                    row.bitName,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')
                                  // Keep the arrow on the same line as the last word
                                  const splitAt = label.lastIndexOf(' ') + 1
                                  return (
                                    <>
                                      {label.slice(0, splitAt)}
                                      <span className="collection-build-last-word">
                                        {label.slice(splitAt)}
                                        <svg
                                          className="collection-build-edit-icon"
                                          viewBox="0 0 8 12"
                                          aria-hidden="true"
                                        >
                                          <path d="M1.5 1 6.5 6l-5 5" />
                                        </svg>
                                      </span>
                                    </>
                                  )
                                })()}
                              </button>
                            )}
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
                              {row.lockChip?.imageUrl && (
                                <img
                                  className="collection-part-image"
                                  src={row.lockChip.imageUrl}
                                  alt={`${row.lockChipName} Lock Chip`}
                                  title={`Lock Chip: ${row.lockChipName}`}
                                  referrerPolicy="no-referrer"
                                  loading="lazy"
                                />
                              )}
                              {row.overBlade?.imageUrl && (
                                <img
                                  className="collection-part-image"
                                  src={row.overBlade.imageUrl}
                                  alt={`${row.overBladeName} Over Blade`}
                                  title={`Over Blade: ${row.overBladeName}`}
                                  referrerPolicy="no-referrer"
                                  loading="lazy"
                                />
                              )}
                              {row.assistBlade?.imageUrl && (
                                <img
                                  className="collection-part-image"
                                  src={row.assistBlade.imageUrl}
                                  alt={`${row.assistBladeName} Assist Blade`}
                                  title={`Assist Blade: ${row.assistBladeName}`}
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
                      )
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
          </section>
          {!collectionState.error && (
            <section
              className="collection-parts-section"
              aria-labelledby="collection-parts-title"
            >
              <div className="collection-section-heading">
                <h2 id="collection-parts-title">My parts</h2>
                {collectionState.parts.length > 0 && (
                  <button
                    className="collection-edit-toggle"
                    type="button"
                    aria-pressed={isEditingParts}
                    aria-label={isEditingParts ? 'Done editing parts' : 'Edit parts'}
                    onClick={togglePartsEditMode}
                  >
                    {isEditingParts ? 'Done' : 'Edit'}
                  </button>
                )}
              </div>
              {collectionActionFeedback?.scope === 'parts' && (
                <p
                  className={`collection-action-feedback${
                    collectionActionFeedback.isError ? ' is-error' : ''
                  }`}
                  role="status"
                >
                  {collectionActionFeedback.message}
                </p>
              )}
              {pendingRemovePart && (
                <div
                  ref={removePartConfirmationRef}
                  className="collection-delete-confirmation"
                  role="group"
                  aria-labelledby="part-remove-title"
                  aria-describedby="part-remove-description"
                >
                  <div>
                    <h2 id="part-remove-title">
                      Remove {pendingRemovePart.displayName}?
                    </h2>
                    <p id="part-remove-description">
                      {pendingRemovePart.buildNames.length > 0
                        ? `It’s used in ${pendingRemovePart.buildNames.length} ${
                            pendingRemovePart.buildNames.length === 1
                              ? 'build'
                              : 'builds'
                          } (${pendingRemovePart.buildNames.join(', ')}), which will also be deleted.`
                        : 'It isn’t used in any builds.'}{' '}
                      This can’t be undone.
                    </p>
                  </div>
                  <div className="collection-delete-actions">
                    <button
                      className="collection-cancel-delete"
                      type="button"
                      onClick={() => setPendingRemovePart(null)}
                    >
                      Cancel
                    </button>
                    <button
                      className="collection-confirm-delete"
                      type="button"
                      onClick={removePendingPart}
                    >
                      {pendingRemovePart.buildNames.length > 0
                        ? 'Remove part and builds'
                        : 'Remove part'}
                    </button>
                  </div>
                </div>
              )}
              <div
                className={`collection-inventory-grid${
                  isEditingParts ? ' is-editing' : ''
                }`}
              >
                {[
                  ['Blades', collectionInventory.blades],
                  ['Ratchets', collectionInventory.ratchets],
                  ['Bits', collectionInventory.bits],
                  ...(collectionInventory.lockChips.length
                    ? [['Lock Chips', collectionInventory.lockChips]]
                    : []),
                  ...(collectionInventory.overBlades.length
                    ? [['Over Blades', collectionInventory.overBlades]]
                    : []),
                  ...(collectionInventory.assistBlades.length
                    ? [['Assist Blades', collectionInventory.assistBlades]]
                    : []),
                ].map(([title, parts]) => {
                  const sectionId = `collection-${title.toLowerCase().replace(/\s+/g, '-')}-title`
                  const tableId = `collection-${title.toLowerCase().replace(/\s+/g, '-')}-parts`
                  const isCollapsed = collapsedPartGroups.includes(title)
                  const partCount = parts.reduce(
                    (total, part) => total + part.count,
                    0,
                  )

                  return (
                    <section
                      className="collection-inventory-group"
                      key={title}
                      aria-labelledby={sectionId}
                    >
                      <h3 id={sectionId}>
                        <button
                          className="inventory-group-toggle"
                          type="button"
                          aria-expanded={!isCollapsed}
                          aria-controls={tableId}
                          onClick={() => togglePartGroup(title)}
                        >
                          <span>{title}</span>
                          <span className="inventory-group-count">
                            {partCount}
                          </span>
                          <svg
                            className="inventory-group-chevron"
                            viewBox="0 0 12 8"
                            aria-hidden="true"
                          >
                            <path d="M1 1.5 6 6.5l5-5" />
                          </svg>
                        </button>
                      </h3>
                      <table
                        id={tableId}
                        className="collection-inventory-table"
                        hidden={isCollapsed}
                      >
                        <thead>
                          <tr>
                            <th scope="col">Image</th>
                            <th scope="col">Name</th>
                            <th scope="col">Qty</th>
                          </tr>
                        </thead>
                        <tbody>
                          {parts.length > 0 ? (
                            parts.map((part) => (
                              <tr key={part.key}>
                                <td>
                                  {part.imageUrl && (
                                    <img
                                      className="collection-inventory-image"
                                      src={part.imageUrl}
                                      alt=""
                                      loading="lazy"
                                      referrerPolicy="no-referrer"
                                    />
                                  )}
                                </td>
                                <td>
                                  {part.id && partCatalogs[part.type]?.some(
                                    (item) => item.id === part.id,
                                  ) ? (
                                    <button
                                      className="collection-inventory-name collection-inventory-link"
                                      type="button"
                                      title={part.name}
                                      onClick={() => openPart(part.type, part.id)}
                                    >
                                      {part.name}
                                    </button>
                                  ) : (
                                    <span
                                      className="collection-inventory-name"
                                      title={part.name}
                                    >
                                      {part.name}
                                    </span>
                                  )}
                                </td>
                                <td>
                                  {isEditingParts ? (
                                    <div className="qty-stepper">
                                      <button
                                        type="button"
                                        aria-label={
                                          part.count > 1
                                            ? `One fewer ${part.name}`
                                            : `Remove ${part.name}`
                                        }
                                        disabled={Boolean(pendingRemovePart)}
                                        onClick={() => changePartQuantity(part, -1)}
                                      >
                                        −
                                      </button>
                                      <span>{part.count}</span>
                                      <button
                                        type="button"
                                        aria-label={`One more ${part.name}`}
                                        disabled={Boolean(pendingRemovePart)}
                                        onClick={() => changePartQuantity(part, 1)}
                                      >
                                        +
                                      </button>
                                    </div>
                                  ) : (
                                    part.count
                                  )}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="3">No parts saved yet</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </section>
                  )
                })}
              </div>
            </section>
          )}
        </section>
      )}

      {!route && activeCredits.length > 0 && (
        <footer
          className={`credits-footer${
            activeView === 'builds' ? ' credits-footer-collection' : ''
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

      <footer className="site-footer">
        <p>
          Part info and images from the{' '}
          <a href="https://beyblade.fandom.com/" target="_blank" rel="noreferrer">
            Beyblade Wiki
          </a>{' '}
          (Fandom). Text is shared under{' '}
          <a
            href="https://creativecommons.org/licenses/by-sa/3.0/"
            target="_blank"
            rel="noreferrer"
          >
            CC BY-SA
          </a>
          .
        </p>
        <p>
          MYBEYS is a fan project, not affiliated with Takara Tomy, Hasbro or
          Fandom.
        </p>
      </footer>
    </main>
  )
}

export default App