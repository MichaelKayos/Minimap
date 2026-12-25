// Sucht in den Transkripten von Claude Code die Zeile, mit der ein Turn am Limit abgelehnt wurde (mehrere-konten/17),
// und gibt nur ihren Aufbau aus. Texte, Kennungen, Pfade und Zahlen sind ersetzt. Liest nur, schreibt und sendet nichts.
// Der Nutzer startet es selbst und sieht die Ausgabe durch, bevor er sie weitergibt:
//   node .scratch/mehrere-konten/research/konten/limit-zeile.mjs [Konfigurationsordner …]
// Ohne Ordner: CLAUDE_CONFIG_DIR, sonst ~/.claude. Je weiteres Konto seinen Ordner dazu nennen.
import { createReadStream } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

/** Felder, deren kurzer Wert den Aufbau beschreibt und niemanden nennt. */
const OPEN = new Set(['type', 'subtype', 'role', 'stop_reason', 'error', 'entrypoint', 'sessionKind', 'version', 'status'])
/** Wörter, die in der Meldung stehen bleiben; alles andere wird zu „…“, jede Ziffer zu 9. */
const WORDS = new Set(
  'you your youve have hit reached limit limits usage session weekly daily hour hours opus sonnet reset resets at on in am pm rate api error'.split(' ')
)
const PER_KIND = 2

const words = (text) =>
  text
    .slice(0, 300)
    .replace(/['’]/g, '')
    .replace(/[\p{L}\p{N}_@./\\:-]+/gu, (word) => {
      if (/^\d{1,2}(:\d\d)?(am|pm)?[.:]?$/i.test(word)) return word.replace(/\d/g, '9')
      return WORDS.has(word.toLowerCase().replace(/[.:]$/, '')) ? word : '…'
    })

function shape(value, key = '') {
  if (Array.isArray(value)) return value.slice(0, 3).map((item) => shape(item, key))
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([name, item]) => [/^[A-Za-z_]{1,40}$/.test(name) ? name : '…', shape(item, name)])
    )
  if (typeof value === 'number') return '<Zahl>'
  if (typeof value !== 'string') return value
  if (OPEN.has(key) && /^[a-z0-9_.-]{1,40}$/i.test(value)) return value
  return key === 'text' ? words(value) : '<Text>'
}

const isLimit = (line) =>
  line.isApiErrorMessage === true && /rate_limit|limit/i.test(JSON.stringify([line.error, line.message?.content]))

async function* transcripts(folder) {
  const entries = await readdir(join(folder, 'projects'), { recursive: true, withFileTypes: true }).catch(() => [])
  for (const entry of entries)
    if (entry.isFile() && entry.name.endsWith('.jsonl')) yield join(entry.parentPath, entry.name)
}

const seen = new Map()
let files = 0
async function scan(file) {
  files++
  let open
  for await (const text of createInterface({ input: createReadStream(file), crlfDelay: Infinity })) {
    // Fast alle Zeilen scheiden ohne Lesen des JSON aus.
    if (!open && !text.includes('isApiErrorMessage')) continue
    let line
    try {
      line = JSON.parse(text)
    } catch {
      continue
    }
    if (open && open.next.length < 3) open.next.push(shape(line.type, 'type'))
    if (!isLimit(line)) continue
    const kind = [line.entrypoint, line.sessionKind].map((part) => shape(part ?? '-', 'type')).join(' / ')
    const found = seen.get(kind) ?? []
    seen.set(kind, found)
    if (found.length >= PER_KIND) continue
    found.push((open = { line: shape(line), next: [] }))
  }
}

const given = process.argv.slice(2)
for (const folder of given.length ? given : [process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude')])
  for await (const file of transcripts(folder)) await scan(file).catch(() => {})

console.log(`${files} Transkripte gelesen.`)
if (!seen.size) console.log('Keine Ablehnung am Limit gefunden. Nach dem nächsten Limit noch einmal starten.')
for (const [kind, found] of seen)
  for (const { line, next } of found)
    console.log(`\nHerkunft: ${kind}\nDanach: ${next.join(', ') || 'nichts'}\n${JSON.stringify(line, null, 2)}`)
