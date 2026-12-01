import { readFile, writeFile } from 'node:fs/promises'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { extractHasbroAlias } from './hasbro-alias.js'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const dataPath = path.join(projectRoot, 'src/data/beyblades.json')
const apiUrl = 'https://beyblade.fandom.com/api.php'
const args = process.argv.slice(2)

function getOption(name) {
  const index = args.indexOf(`--${name}`)
  return index === -1 ? undefined : args[index + 1]
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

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
  if (result.error) {
    throw new Error(`Fandom API error: ${result.error.info}`)
  }

  return result
}

const requestedTitle = getOption('title')
if (!requestedTitle) {
  throw new Error(
    'Usage: npm run import:beyblade -- --title "GloryValkyrie LF" [--id glory-valkyrie] [--image "File:..."] [--default-ratchet 1-60] [--default-bit LF] [--default-bit-name "Low Flat"] [--integrated-ratchet] [--series "Beyblade X"]',
  )
}

const pageResult = await fetchApi({
  action: 'query',
  format: 'json',
  formatversion: '2',
  prop: 'pageimages|categories',
  piprop: 'thumbnail|name',
  pithumbsize: '600',
  cllimit: 'max',
  titles: requestedTitle,
})

const page = pageResult.query?.pages?.[0]
if (!page || page.missing) {
  throw new Error(`No Beyblade Wiki page found for "${requestedTitle}"`)
}

const parsedPage = await fetchApi({
  action: 'parse',
  format: 'json',
  page: page.title,
  prop: 'wikitext',
})
const wikitext = parsedPage.parse?.wikitext?.['*'] || ''
const hasbroAlias = extractHasbroAlias(wikitext)

const selectedImage = getOption('image') || page.pageimage
if (!selectedImage) {
  throw new Error(
    `No page image found for "${page.title}". Choose one with --image "File:..."`,
  )
}
const system = [
  ['Category:Custom Line', 'CX'],
  ['Category:Unique Line', 'UX'],
  ['Category:Basic Line', 'BX'],
].find(([category]) =>
  page.categories?.some((item) => item.title === category),
)?.[1]

const imageTitle = selectedImage.startsWith('File:')
  ? selectedImage
  : `File:${selectedImage}`
const imageResult = await fetchApi({
  action: 'query',
  format: 'json',
  formatversion: '2',
  prop: 'imageinfo',
  iiprop: 'url|extmetadata',
  iiurlwidth: '600',
  titles: imageTitle,
})

const imagePage = imageResult.query?.pages?.[0]
const imageInfo = imagePage?.imageinfo?.[0]
if (!imageInfo) {
  throw new Error(`No image metadata found for "${imageTitle}"`)
}

const metadata = imageInfo.extmetadata || {}
const id = getOption('id') || slugify(page.title)
const entry = {
  id,
  name: page.title,
  takaraTomyName: page.title,
  hasbroName: getOption('hasbro-name') || hasbroAlias || page.title,
  sourceName: 'Beyblade Wiki',
  sourceUrl: `https://beyblade.fandom.com/wiki/${encodeURIComponent(page.title.replaceAll(' ', '_'))}`,
  ...(system ? { system } : {}),
  imageUrl: imageInfo.thumburl || imageInfo.url,
  imagePageUrl: imageInfo.descriptionurl,
  imageLicense: metadata.LicenseShortName?.value?.trim() || 'Unverified',
  imageLicenseUrl: metadata.LicenseUrl?.value || '',
}

const defaultBit = getOption('default-bit')
const defaultBitName = getOption('default-bit-name')
const defaultRatchet = getOption('default-ratchet')
const series = getOption('series')
if (defaultBit) entry.defaultBit = defaultBit
if (defaultBitName) entry.defaultBitName = defaultBitName
if (defaultRatchet) entry.defaultRatchet = defaultRatchet
if (args.includes('--integrated-ratchet')) entry.hasIntegratedRatchet = true
if (series) entry.series = series

let existingEntries = []
try {
  existingEntries = JSON.parse(await readFile(dataPath, 'utf8'))
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}

const existingEntry = existingEntries.find((item) => item.id === id)
const updatedEntry = { ...existingEntry, ...entry }
const entries = existingEntries.some((item) => item.id === id)
  ? existingEntries.map((item) => (item.id === id ? updatedEntry : item))
  : [...existingEntries, updatedEntry]

await writeFile(dataPath, `${JSON.stringify(entries, null, 2)}\n`)
console.log(`Imported "${page.title}" into ${path.relative(projectRoot, dataPath)}`)
console.log(`Image license: ${updatedEntry.imageLicense}`)
