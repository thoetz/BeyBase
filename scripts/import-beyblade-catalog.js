import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { extractHasbroAlias } from './hasbro-alias.js'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const dataPath = path.join(projectRoot, 'src/data/beyblades.json')
const apiUrl = 'https://beyblade.fandom.com/api.php'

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

async function getCategoryTitles() {
  const titles = []
  let continuation

  do {
    const params = {
      action: 'query',
      format: 'json',
      list: 'categorymembers',
      cmtitle: 'Category:Blades',
      cmlimit: '500',
    }
    if (continuation) params.cmcontinue = continuation

    const result = await fetchApi(params)
    titles.push(...(result.query?.categorymembers || []).map((page) => page.title))
    continuation = result.continue?.cmcontinue
  } while (continuation)

  return titles
}

async function importBlade(pageTitle) {
  const name = bladeName(pageTitle)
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
  const type = normalizeType(wikitext.match(/\|Type\s*=\s*([^\n|]+)/i)?.[1])
  const system = [
    ['Category:Custom Line', 'CX'],
    ['Category:Unique Line', 'UX'],
    ['Category:Basic Line', 'BX'],
  ].find(([category]) =>
    page.categories?.some((item) => item.title === category),
  )?.[1]

  const hasbroAlias = extractHasbroAlias(wikitext)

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

  return {
    id: slugify(name),
    name,
    takaraTomyName: name,
    hasbroName: hasbroAlias || name,
    ...(type ? { type } : {}),
    series: 'Beyblade X',
    ...(system ? { system } : {}),
    sourceName: 'Beyblade Wiki',
    sourceUrl: `https://beyblade.fandom.com/wiki/${encodeURIComponent(pageTitle.replaceAll(' ', '_'))}`,
    ...(imageUrl ? { imageUrl } : {}),
    ...(imagePageUrl ? { imagePageUrl } : {}),
    imageLicense,
    imageLicenseUrl,
  }
}

let existingEntries = []
try {
  existingEntries = JSON.parse(await readFile(dataPath, 'utf8'))
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}

const categoryTitles = await getCategoryTitles()
let importedCount = 0
let updatedCount = 0

for (const pageTitle of categoryTitles) {
  const entry = await importBlade(pageTitle)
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
      ...(entry.type ? { type: entry.type } : {}),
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
