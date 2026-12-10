import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { extractHasbroAlias } from './hasbro-alias.js'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const dataPath = path.join(projectRoot, 'src/data/beyblades.json')
const apiUrl = 'https://beyblade.fandom.com/api.php'
const componentCatalogs = [
  {
    category: 'Assist Blades',
    type: 'assist-blade',
    prefixes: [{ value: 'Assist Blade - ' }],
    file: 'assist-blades.json',
  },
  {
    category: 'Lock Chips',
    type: 'lock-chip',
    prefixes: [{ value: 'Lock Chip - ' }],
    extraPageTitles: ['Lock Chip - Bucks'],
    file: 'lock-chips.json',
  },
  {
    category: 'Over Blades',
    type: 'over-blade',
    prefixes: [{ value: 'Over Blade - ' }],
    file: 'over-blades.json',
  },
  {
    category: 'Blades',
    type: 'blade',
    prefixes: [
      { value: 'Main Blade - ', idPrefix: 'main-blade-' },
      { value: 'Metal Blade - ', idPrefix: 'metal-blade-' },
    ],
    extraPageTitles: ['Main Blade - Antlers', 'Main Blade - Courage'],
    file: 'cx-blades.json',
  },
]

async function fetchApi(params) {
  const url = new URL(apiUrl)
  url.search = new URLSearchParams(params)
  const response = await fetch(url, {
    headers: { 'User-Agent': 'BeyBase/1.0 (local data importer)' },
  })

  if (!response.ok) {
    throw new Error(`Fandom API request failed with status ${response.status}`)
  }

  const result = await response.json()
  if (result.error) throw new Error(`Fandom API error: ${result.error.info}`)
  return result
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function bladeName(pageTitle) {
  return pageTitle.replace(/^Blade\s+-\s+/i, '').trim()
}

function normalizeType(value) {
  const type = value?.trim()
  return ['Attack', 'Stamina', 'Balance', 'Defense'].find(
    (candidate) => candidate.toLowerCase() === type?.toLowerCase(),
  )
}

async function getCategoryTitles(category) {
  const titles = []
  let continuation

  do {
    const params = {
      action: 'query',
      format: 'json',
      list: 'categorymembers',
      cmtitle: category,
      cmlimit: '500',
    }
    if (continuation) params.cmcontinue = continuation

    const result = await fetchApi(params)
    titles.push(...(result.query?.categorymembers || []).map((page) => page.title))
    continuation = result.continue?.cmcontinue
  } while (continuation)

  return titles
}

function getInfoboxValue(wikitext, field) {
  return (
    wikitext
      .match(new RegExp(`^\\|${field}\\s*=\\s*([^\\r\\n|]*)`, 'im'))?.[1]
      ?.replace(/<!--.*?-->/g, '')
      .trim() || ''
  )
}

function getBitAcronym(name) {
  return name
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
}

async function getImageMetadata(page) {
  let imageUrl = ''
  let imagePageUrl = ''
  let imageLicense = 'Unverified'
  let imageLicenseUrl = ''

  if (page.pageimage) {
    const imageTitle = page.pageimage.startsWith('File:')
      ? page.pageimage
      : `File:${page.pageimage}`
    const imageResult = await fetchApi({
      action: 'query',
      format: 'json',
      formatversion: '2',
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      iiurlwidth: '600',
      titles: imageTitle,
    })
    const imageInfo = imageResult.query?.pages?.[0]?.imageinfo?.[0]
    if (imageInfo) {
      const metadata = imageInfo.extmetadata || {}
      imageUrl = imageInfo.thumburl || imageInfo.url || ''
      imagePageUrl = imageInfo.descriptionurl || ''
      imageLicense = metadata.LicenseShortName?.value?.trim() || 'Unverified'
      imageLicenseUrl = metadata.LicenseUrl?.value || ''
    }
  }

  return { imageUrl, imagePageUrl, imageLicense, imageLicenseUrl }
}

async function importBlade(pageTitle, system) {
  const isCustomLine = system === 'CX'
  const name = isCustomLine ? pageTitle : bladeName(pageTitle)
  const pageResult = await fetchApi({
    action: 'query',
    format: 'json',
    formatversion: '2',
    prop: 'pageimages|categories',
    piprop: 'thumbnail|name',
    pithumbsize: '600',
    cllimit: 'max',
    titles: pageTitle,
  })
  const page = pageResult.query?.pages?.[0]
  if (!page || page.missing) return null

  const parsedPage = await fetchApi({
    action: 'parse',
    format: 'json',
    page: pageTitle,
    prop: 'wikitext',
  })
  const wikitext = parsedPage.parse?.wikitext?.['*'] || ''
  const type = normalizeType(getInfoboxValue(wikitext, 'Type'))
  const hasbroAlias = extractHasbroAlias(wikitext)
  const sourceUrl = `https://beyblade.fandom.com/wiki/${encodeURIComponent(pageTitle.replaceAll(' ', '_'))}`

  const imageMetadata = await getImageMetadata(page)

  const ratchet = isCustomLine ? getInfoboxValue(wikitext, 'Ratchet') : ''
  const bitName = isCustomLine ? getInfoboxValue(wikitext, 'Bit') : ''
  const defaultSetups =
    ratchet && bitName
      ? [
          {
            id: slugify(`${ratchet}-${bitName}`),
            ratchet,
            bitName,
            bit: getBitAcronym(bitName),
            sources: [],
          },
        ]
      : []

  return {
    id: slugify(name),
    name,
    takaraTomyName: name,
    hasbroName: hasbroAlias || name,
    ...(type ? { type } : {}),
    series: 'Beyblade X',
    system,
    sourceName: 'Beyblade Wiki',
    sourceUrl,
    ...(imageMetadata.imageUrl ? { imageUrl: imageMetadata.imageUrl } : {}),
    ...(imageMetadata.imagePageUrl
      ? { imagePageUrl: imageMetadata.imagePageUrl }
      : {}),
    imageLicense: imageMetadata.imageLicense,
    imageLicenseUrl: imageMetadata.imageLicenseUrl,
    ...(defaultSetups.length ? { defaultSetups } : {}),
  }
}

async function importComponent(pageTitle, { type, value, idPrefix = '' }) {
  const pageResult = await fetchApi({
    action: 'query',
    format: 'json',
    formatversion: '2',
    prop: 'pageimages',
    piprop: 'thumbnail|name',
    pithumbsize: '600',
    titles: pageTitle,
  })
  const page = pageResult.query?.pages?.[0]
  if (!page || page.missing) return null

  const name = pageTitle.replace(new RegExp(`^${value}`, 'i'), '').trim()
  const imageMetadata = await getImageMetadata(page)
  return {
    id: `${idPrefix}${slugify(name)}`,
    name,
    ...(type === 'blade' ? { system: 'CX', series: 'Beyblade X' } : {}),
    sourceName: 'Beyblade Wiki',
    sourceUrl: `https://beyblade.fandom.com/wiki/${encodeURIComponent(pageTitle.replaceAll(' ', '_'))}`,
    ...(imageMetadata.imageUrl ? { imageUrl: imageMetadata.imageUrl } : {}),
    ...(imageMetadata.imagePageUrl
      ? { imagePageUrl: imageMetadata.imagePageUrl }
      : {}),
    imageLicense: imageMetadata.imageLicense,
    imageLicenseUrl: imageMetadata.imageLicenseUrl,
  }
}

async function importComponentCatalog(
  { category, type, prefixes, extraPageTitles = [], file },
  pageTitles,
) {
  const componentPath = path.join(projectRoot, 'src/data', file)
  let existingComponents = []
  try {
    existingComponents = JSON.parse(await readFile(componentPath, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  const matchingPages = [...new Set([...pageTitles, ...extraPageTitles])].flatMap(
    (pageTitle) => {
    const prefix = prefixes.find(({ value }) =>
      pageTitle.toLowerCase().startsWith(value.toLowerCase()),
    )
    return prefix ? [{ pageTitle, prefix: { ...prefix, type } }] : []
    },
  )
  const importedComponents = (
    await Promise.all(
      matchingPages.map(({ pageTitle, prefix }) =>
        importComponent(pageTitle, prefix),
      ),
    )
  ).filter(Boolean)

  const componentsById = new Map(
    existingComponents.map((component) => [component.id, component]),
  )
  importedComponents.forEach((component) => {
    componentsById.set(component.id, {
      ...component,
      ...componentsById.get(component.id),
    })
  })

  const components = Array.from(componentsById.values())
  await writeFile(componentPath, `${JSON.stringify(components, null, 2)}\n`)
  console.log(`Updated ${importedComponents.length} ${category} entries.`)
}

async function importCxDefaultSetups() {
  const catalogPaths = [
    'cx-blades.json',
    'lock-chips.json',
    'over-blades.json',
    'assist-blades.json',
    'ratchets.json',
    'bits.json',
  ]
  const catalogs = await Promise.all(
    catalogPaths.map(async (file) =>
      JSON.parse(await readFile(path.join(projectRoot, 'src/data', file), 'utf8')),
    ),
  )
  const [blades, lockChips, overBlades, assistBlades, ratchets, bits] = catalogs
  const setupsByBlade = new Map()
  let importedSetups = 0

  for (const pageTitle of await getCategoryTitles(
    'Category:Custom Line Beyblades',
  )) {
    const result = await fetchApi({
      action: 'parse',
      format: 'json',
      page: pageTitle,
      prop: 'wikitext',
    })
    const wikitext = result.parse?.wikitext?.['*'] || ''
    const mainBlade = getInfoboxValue(wikitext, 'MainBlade')
    const metalBlade = getInfoboxValue(wikitext, 'MetalBlade')
    const bladeName =
      metalBlade || mainBlade || getInfoboxValue(wikitext, 'Blade')
    const bladeId = metalBlade
      ? `metal-blade-${slugify(bladeName)}`
      : `main-blade-${slugify(bladeName)}`
    const blade = blades.find((part) => part.id === bladeId)
    const lockChip = lockChips.find(
      (part) => part.name === getInfoboxValue(wikitext, 'LockChip'),
    )
    const overBladeName = getInfoboxValue(wikitext, 'OverBlade')
    const overBlade = overBladeName
      ? overBlades.find((part) => part.name === overBladeName)
      : undefined
    const assistBlade = assistBlades.find(
      (part) => part.name === getInfoboxValue(wikitext, 'AssistBlade'),
    )
    const ratchet = ratchets.find(
      (part) => part.name === getInfoboxValue(wikitext, 'Ratchet'),
    )
    const bit = bits.find(
      (part) => part.name === getInfoboxValue(wikitext, 'Bit'),
    )

    if (!blade || !lockChip || !assistBlade || !ratchet || !bit) continue

    const setup = {
      id: slugify(
        [
          lockChip.name,
          blade.name,
          overBlade?.name,
          assistBlade.name,
          ratchet.name,
          bit.name,
        ]
          .filter(Boolean)
          .join('-'),
      ),
      lockChip: lockChip.name,
      ...(overBlade ? { overBlade: overBlade.name } : {}),
      assistBlade: assistBlade.name,
      ratchet: ratchet.name,
      bitName: bit.name,
      bit: getBitAcronym(bit.name),
      sources: [
        {
          name: pageTitle,
          url: `https://beyblade.fandom.com/wiki/${encodeURIComponent(pageTitle.replaceAll(' ', '_'))}`,
        },
      ],
    }
    const bladeSetups = setupsByBlade.get(blade.id) || new Map()
    bladeSetups.set(setup.id, setup)
    setupsByBlade.set(blade.id, bladeSetups)
    importedSetups += 1
  }

  const bladesWithSetups = blades.map((blade) => ({
    ...blade,
    defaultSetups: Array.from(setupsByBlade.get(blade.id)?.values() || []),
  }))
  await writeFile(
    path.join(projectRoot, 'src/data/cx-blades.json'),
    `${JSON.stringify(bladesWithSetups, null, 2)}\n`,
  )
  console.log(
    `Added ${importedSetups} CX stock combos across ${setupsByBlade.size} blades.`,
  )
}

let existingEntries = []
try {
  existingEntries = JSON.parse(await readFile(dataPath, 'utf8'))
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}
existingEntries = existingEntries.filter((entry) => entry.system !== 'CX')

const categoryTitlesBySystem = await Promise.all([
  getCategoryTitles('Category:Basic Line').then((titles) => [
    'BX',
    titles.filter((title) => /^Blade\s+-\s+/i.test(title)),
  ]),
  getCategoryTitles('Category:Unique Line').then((titles) => [
    'UX',
    titles.filter((title) => /^Blade\s+-\s+/i.test(title)),
  ]),
])
const titlesByPage = new Map()
categoryTitlesBySystem.forEach(([system, titles]) => {
  titles.forEach((title) => {
    const currentSystem = titlesByPage.get(title)
    if (!currentSystem || system === 'UX') titlesByPage.set(title, system)
  })
})

let importedCount = 0
let updatedCount = 0

for (const [pageTitle, system] of titlesByPage) {
  const entry = await importBlade(pageTitle, system)
  if (!entry) continue

  const existingIndex = existingEntries.findIndex((item) =>
    item.id === entry.id ||
    item.name === entry.name ||
    item.takaraTomyName === entry.takaraTomyName,
  )

  if (existingIndex >= 0) {
    const existing = existingEntries[existingIndex]
    const updated = {
      ...entry,
      ...existing,
      system: entry.system,
      ...(entry.type ? { type: entry.type } : {}),
      ...(entry.defaultSetups?.length && !existing.defaultSetups?.length
        ? { defaultSetups: entry.defaultSetups }
        : {}),
    }
    existingEntries[existingIndex] = updated
    updatedCount += 1
  } else {
    existingEntries.push(entry)
    importedCount += 1
  }
}

await writeFile(dataPath, `${JSON.stringify(existingEntries, null, 2)}\n`)
console.log(`Updated ${updatedCount} existing Blades and imported ${importedCount} new Blades.`)
console.log(`Database now contains ${existingEntries.length} Blades.`)

const customLinePartTitles = await getCategoryTitles(
  'Category:Custom Line Parts',
)
await Promise.all(
  componentCatalogs.map((catalog) =>
    importComponentCatalog(catalog, customLinePartTitles),
  ),
)
await importCxDefaultSetups()
