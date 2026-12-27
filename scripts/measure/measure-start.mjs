// Startzeit der App, vorher und nachher (erweiterungen/19, Kriterium 5; performance/03): misst zwei Bauten derselben
// Art (`electron-vite build`) abwechselnd, je Lauf mit frischem Profil, und liest die Zeile `start` aus `main.log`
// (`ready`, `window`, `first-paint`, `usable`, Millisekunden ab `performance.timeOrigin`). Je Bau ein Aufwärmlauf, der
// nicht zählt; danach V, N, V, N … je `--runs` gewertete Läufe. Ein Lauf ohne Zeile in 60 s zählt nicht und wird
// wiederholt (höchstens dreimal). Reine Messhülle, gehört nicht zur Suite; spätere Messungen (36) nutzen sie mit
// eigenem `--name`.
//
// Szenarien (`--scenario`): `fresh` (Vorgabe) startet mit leerem Profil; `recent` legt vor jedem Lauf ein Profil mit
// zuletzt geöffneten Ordnern an (`environments.json`, Ordner aus `--folder=<pfad>`, mehrfach möglich, Vorgabe: dieses
// Repository). Die Startseite fragt dann für jeden Ordner die Sessions (`sessions.overviews`) und damit die
// eigenen Sessions der Erweiterungen (Inbox, `ownSessions`); nur so misst der Lauf diesen Pfad (erweiterungen/19).
//
// Aufruf: node scripts/measure/measure-start.mjs --out=<bau vorher> --out=<bau nachher> [--runs=5] [--name=19]
//   [--scenario=fresh|recent] [--folder=<pfad>]
// Ergebnis: artifacts/start-<name>/runs.jsonl (Rohwerte) und summary.json (Median je Abschnitt und Bau, bestanden mit
// Median(nachher, usable) ≤ 1,05 × Median(vorher, usable); streuen die Vorher-Werte über 10 % ihres Medians, steht
// das in `spread` und die Messung braucht 10 Paare).
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, appendFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const args = process.argv.slice(2)
const outs = args.filter((arg) => arg.startsWith('--out=')).map((arg) => resolve(arg.slice('--out='.length)))
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const runs = Number(option('runs', '5'))
const name = option('name', '19')
const scenario = option('scenario', 'fresh')
const folders = args.filter((arg) => arg.startsWith('--folder=')).map((arg) => resolve(arg.slice('--folder='.length)))
if (outs.length !== 2 || !Number.isInteger(runs) || runs < 1 || !['fresh', 'recent'].includes(scenario)) {
  console.error(
    'Aufruf: node scripts/measure/measure-start.mjs --out=<vorher> --out=<nachher> [--runs=5] [--name=19] [--scenario=fresh|recent] [--folder=<pfad>]'
  )
  process.exit(2)
}
const recent = folders.length > 0 ? folders : [resolve(import.meta.dirname, '..', '..')]

/** Das Profil vor dem Lauf: leer, oder mit zuletzt geöffneten Ordnern (Format von `environment/recent-environments.ts`). */
function prepare(profile) {
  if (scenario !== 'recent') return
  const entries = recent.map((path, index) => ({ path, openedAt: Date.now() - index * 1000 }))
  writeFileSync(join(profile, 'environments.json'), JSON.stringify({ version: 1, entries }))
}

const electron = createRequire(join(import.meta.dirname, '..', '..', 'package.json'))('electron')
const target = resolve('artifacts', `start-${name}`)
mkdirSync(target, { recursive: true })
const SECTIONS = ['ready', 'window', 'first-paint', 'usable']

/** Die Werte einer Zeile `start` (ein JSON-Objekt mit allen Abschnitten), sonst keine. */
function valuesIn(line) {
  const found = /\{[^{}]*"usable"[^{}]*\}/.exec(line)
  if (!found) return undefined
  try {
    const values = JSON.parse(found[0])
    return SECTIONS.every((key) => typeof values[key] === 'number') ? values : undefined
  } catch {
    // Keine JSON-Zeile.
    return undefined
  }
}

/** Die Werte der Zeile `start` in `main.log`, oder keine. */
function startLine(profile) {
  const log = join(profile, 'logs', 'main.log')
  if (!existsSync(log)) return undefined
  return readFileSync(log, 'utf8')
    .split('\n')
    .map(valuesIn)
    .find((values) => values !== undefined)
}

/** Beendet den Prozessbaum (Windows: `taskkill /T /F`). */
function kill(child) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  else child.kill('SIGKILL')
}

/** Löscht das Profil. Unter Windows hält ein beendeter Prozess es manchmal noch fest; der Messwert steht schon fest. */
function removeProfile(profile) {
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  } catch (error) {
    console.warn(`Profil bleibt liegen: ${profile} (${error instanceof Error ? error.message : error})`)
  }
}

/** Ein Lauf mit neuem Profil (je nach Szenario vorbereitet): die Werte der Zeile `start`, oder keine nach 60 s. */
async function once(out) {
  const profile = mkdtempSync(join(tmpdir(), `start-${name}-`))
  prepare(profile)
  const child = spawn(electron, [join(out, 'main', 'index.js'), `--user-data-dir=${profile}`], { stdio: 'ignore' })
  const until = Date.now() + 60_000
  let values
  while (!values && Date.now() < until) {
    await new Promise((done) => setTimeout(done, 250))
    values = startLine(profile)
  }
  kill(child)
  await new Promise((done) => setTimeout(done, 500))
  removeProfile(profile)
  return values
}

/** Ein gewerteter Lauf, bei einem Lauf ohne Zeile höchstens dreimal versucht. */
async function counted(out) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const values = await once(out)
    if (values) return values
  }
  throw new Error(`Keine Zeile start von ${out}`)
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

const [before, after] = outs
for (const out of outs) await once(out)
/** @typedef {Record<string, number> & { usable: number }} Values */
/** @type {{ before: Values[], after: Values[] }} */
const results = { before: [], after: [] }
for (let run = 0; run < runs; run++)
  for (const label of /** @type {const} */ (['before', 'after'])) {
    const values = await counted(label === 'before' ? before : after)
    results[label].push(values)
    appendFileSync(join(target, 'runs.jsonl'), `${JSON.stringify({ build: label, scenario, run, ...values })}\n`)
  }

const summary = /** @type {{ before: Values, after: Values }} */ (
  Object.fromEntries(
    Object.entries(results).map(([label, list]) => [
      label,
      Object.fromEntries(SECTIONS.map((key) => [key, median(list.map((values) => values[key]))]))
    ])
  )
)
const usableBefore = results.before.map((values) => values.usable)
const spread = (Math.max(...usableBefore) - Math.min(...usableBefore)) / summary.before.usable
const passed = summary.after.usable <= 1.05 * summary.before.usable
writeFileSync(
  join(target, 'summary.json'),
  JSON.stringify({ before, after, scenario, runs, summary, spread, passed }, null, 2)
)
console.log(JSON.stringify({ summary, spread, passed }, null, 2))
