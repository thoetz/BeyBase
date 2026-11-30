import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const execFileAsync = promisify(execFile)
const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const dataPath = path.join(projectRoot, 'src/data/beyblades.json')
const apiUrl = 'https://beyblade.fandom.com/api.php'

async function fetchApi(params) {
  const url = new URL(apiUrl)
  url.search = new URLSearchParams(params)
  const response = await fetch(url, {
    headers: { 'User-Agent': 'BeyBase/1.0 (local data importer)' },
  })
  const result = await response.json()
  if (result.error) throw new Error(`Fandom API error: ${result.error.info}`)
  return result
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

const { stdout: originalJson } = await execFileAsync('git', ['show', 'HEAD:src/data/beyblades.json'], {
  cwd: projectRoot,
})
const originalEntries = JSON.parse(originalJson)
const currentEntries = JSON.parse(await readFile(dataPath, 'utf8'))
const entriesByName = new Map(currentEntries.map((entry) => [entry.name, entry]))
const entriesById = new Map(currentEntries.map((entry) => [entry.id, entry]))
const keptEntries = [...originalEntries]
const keptNames = new Set(originalEntries.map((entry) => entry.name))

for (const pageTitle of await getCategoryTitles()) {
  const parsed = await fetchApi({
    action: 'parse',
    format: 'json',
    page: pageTitle,
    prop: 'wikitext',
  })
  const wikitext = parsed.parse?.wikitext?.['*'] || ''
  const isBeybladeX = /\|Series\s*=\s*Beyblade X/i.test(wikitext)
  if (!isBeybladeX) continue

  const name = pageTitle.replace(/^Blade\s+-\s+/i, '').trim()
  if (keptNames.has(name)) continue

  const current = entriesByName.get(name) || entriesById.get(name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))
  if (!current) continue

  const type = normalizeType(wikitext.match(/\|Type\s*=\s*([^\n|]+)/i)?.[1])
  keptEntries.push({ ...current, ...(type ? { type } : {}) })
  keptNames.add(name)
}

await writeFile(dataPath, `${JSON.stringify(keptEntries, null, 2)}\n`)

const counts = Object.fromEntries(['Attack', 'Stamina', 'Balance', 'Defense'].map((type) => [
  type,
  keptEntries.filter((entry) => entry.type === type).length,
]))
counts.Missing = keptEntries.filter((entry) => !entry.type).length
console.log(`Kept ${keptEntries.length} Beyblade X Blades.`)
console.log(counts)
