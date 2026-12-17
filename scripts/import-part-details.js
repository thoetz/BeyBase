// Pulls part details (stats, weight, description, how it's used) from the
// Beyblade Wiki into src/data/part-details.json, so the site never has to
// call the wiki itself. Re-run with `npm run import:part-details` when new
// parts come out.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import process from 'node:process'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const dataDir = path.join(projectRoot, 'src/data')
const outputPath = path.join(dataDir, 'part-details.json')
const apiUrl = 'https://beyblade.fandom.com/api.php'
const wikiPrefix = 'https://beyblade.fandom.com/wiki/'

const partFiles = [
  ['blade', 'beyblades.json'],
  ['blade', 'cx-blades.json'],
  ['ratchet', 'ratchets.json'],
  ['bit', 'bits.json'],
  ['lock-chip', 'lock-chips.json'],
  ['over-blade', 'over-blades.json'],
  ['assist-blade', 'assist-blades.json'],
]

const STAT_FIELDS = {
  AttackStat: 'attack',
  DefenseStat: 'defense',
  StaminaStat: 'stamina',
  DashStat: 'dash',
  BurstResistanceStat: 'burstResistance',
  HeightStat: 'height',
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function fetchPages(titles) {
  const url = new URL(apiUrl)
  url.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    prop: 'revisions',
    rvprop: 'content',
    rvslots: 'main',
    redirects: '1',
    titles: titles.join('|'),
  })
  const response = await fetch(url, {
    headers: { 'User-Agent': 'MYBEYS/1.0 (local data importer)' },
  })
  const result = await response.json()
  if (result.error) throw new Error(`Fandom API error: ${result.error.info}`)

  // Map every requested title (through redirects) to its page text.
  const resolved = new Map(titles.map((title) => [title, title]))
  for (const { from, to } of result.query?.normalized || []) {
    for (const [requested, current] of resolved) {
      if (current === from) resolved.set(requested, to)
    }
  }
  for (const { from, to } of result.query?.redirects || []) {
    for (const [requested, current] of resolved) {
      if (current === from) resolved.set(requested, to)
    }
  }
  const texts = new Map(
    (result.query?.pages || [])
      .filter((page) => !page.missing)
      .map((page) => [
        page.title,
        page.revisions?.[0]?.slots?.main?.content || '',
      ]),
  )
  return new Map(
    titles.map((title) => [title, texts.get(resolved.get(title)) || '']),
  )
}

function stripTemplates(text) {
  let previous
  let current = text
  do {
    previous = current
    current = current.replace(/\{\{[^{}]*\}\}/g, ' ')
  } while (current !== previous)
  return current
}

const PLACEHOLDER = /will be placed here once|please be patient/i

function cleanWikitext(text) {
  return stripTemplates(
    text
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\{\{Translation\|([^|}]*)[^}]*\}\}/gi, '$1')
      .replace(/<ref\b[^>]*>[\s\S]*?<\/ref\s*>/gi, '')
      .replace(/<ref\b[^>]*\/\s*>/gi, ''),
  )
    .replace(/\[\[(?:File|Image|Category):[^\]]*\]\]/gi, '')
    .replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1')
    .replace(/\[https?:\/\/\S+\s+([^\]]+)\]/g, '$1')
    .replace(/'{2,}/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .split(/\n{2,}/)
    .map((paragraph) =>
      paragraph
        .split('\n')
        .map((line) => line.replace(/^[*#:;]+\s*/, '').trim())
        .filter(Boolean)
        .join(' ')
        .replace(/^[^{]*?\}\}\s*/, '')
        .replace(/^-->\s*/, '')
        .replace(/\[\[|\]\]/g, '')
        .replace(/\s+/g, ' ')
        .replace(/\s+([.,;:!?])/g, '$1')
        .trim(),
    )
    .filter(
      (paragraph) =>
        paragraph &&
        !/==/.test(paragraph) &&
        !PLACEHOLDER.test(paragraph) &&
        // A sentence that lost its subject to a template isn't worth showing
        !/^[a-z]/.test(paragraph),
    )
}

function getInfobox(text) {
  const match = text.match(/\{\{Part Infobox([\s\S]*?)\n\}\}/i)
  if (!match) return {}
  const fields = {}
  for (const line of match[1].split('\n|')) {
    const [rawKey, ...rest] = line.replace(/^\|/, '').split('=')
    const key = rawKey?.trim()
    if (key) fields[key] = rest.join('=').trim()
  }
  return fields
}

function getSection(text, heading) {
  const match = text.match(
    new RegExp(`\\n==\\s*${heading}\\s*==[^\\n]*\\n([\\s\\S]*?)(?=\\n==[^=]|$)`, 'i'),
  )
  return match ? match[1] : ''
}

function firstValue(value) {
  return value ? cleanWikitext(value.split(/<br\s*\/?>/i)[0]).join(' ') : ''
}

function parseDetails(text) {
  const infobox = getInfobox(text)
  const stats = {}
  for (const [field, key] of Object.entries(STAT_FIELDS)) {
    const value = Number.parseFloat(infobox[field])
    if (Number.isFinite(value)) stats[key] = value
  }

  const descriptionSection = getSection(text, 'Description').split(/\n===/)[0]
  const descriptionSource =
    descriptionSection.match(
      /<onlyinclude>([\s\S]*?)<\/onlyinclude>/i,
    )?.[1] || descriptionSection
  const overall = cleanWikitext(getSection(text, 'Overall'))
  const intro = cleanWikitext(
    text.replace(/^[\s\S]*?\{\{Part Infobox[\s\S]*?\n\}\}/i, '').split(/\n==/)[0],
  )

  const weight = Number.parseFloat(infobox.Weight)
  return {
    type: firstValue(infobox.Type) || undefined,
    spinDirection: firstValue(infobox.SpinDirection) || undefined,
    weight: Number.isFinite(weight) ? weight : undefined,
    system: firstValue(infobox.System) || undefined,
    releaseJP: firstValue(infobox.ReleaseJP) || undefined,
    releaseUS: firstValue(infobox.ReleaseUS) || undefined,
    stats: Object.keys(stats).length ? stats : undefined,
    intro,
    description: cleanWikitext(descriptionSource),
    overall,
  }
}

async function main() {
  const parts = []
  for (const [type, file] of partFiles) {
    const items = JSON.parse(await readFile(path.join(dataDir, file), 'utf8'))
    for (const item of items) {
      if (!item.sourceUrl?.startsWith(wikiPrefix)) continue
      parts.push({
        key: `${type}:${item.id}`,
        title: decodeURIComponent(
          item.sourceUrl.slice(wikiPrefix.length),
        ).replace(/_/g, ' '),
        sourceUrl: item.sourceUrl,
      })
    }
  }

  const details = {}
  for (let index = 0; index < parts.length; index += 40) {
    const batch = parts.slice(index, index + 40)
    const pages = await fetchPages(batch.map((part) => part.title))
    for (const part of batch) {
      const text = pages.get(part.title)
      if (!text) {
        console.warn(`No wiki page for ${part.key} (${part.title})`)
        continue
      }
      details[part.key] = { ...parseDetails(text), sourceUrl: part.sourceUrl }
    }
    console.log(`Fetched ${Math.min(index + 40, parts.length)}/${parts.length}`)
    await sleep(500)
  }

  await writeFile(outputPath, `${JSON.stringify(details, null, 2)}\n`)
  console.log(`Wrote ${Object.keys(details).length} parts to ${outputPath}`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
