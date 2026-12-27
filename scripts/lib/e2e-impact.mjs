// Gemessene Zuordnung für `node tests/e2e/run.mjs --affected` (testarchitektur/71): welche Quelldateien unter `src/`
// jede Spec-Datei der ersten Stufe im E2E-Bau ausführt. Die Messung (tests/e2e/support/impact.mjs) nimmt die
// V8-Coverage von Hauptprozess und Fenstern; hier liegt die reine Logik: Abbilden auf Quellen, Zusammenführen,
// Auswahl. Unbekanntes bleibt unbekannt: Ohne Eintrag entscheidet die Tabelle (e2e-affected.mjs).
import { readFileSync } from 'node:fs'
import { posix } from 'node:path'
import * as v from 'valibot'

/**
 * Was beim Start der App läuft oder mindestens so viele der gemessenen Spec-Dateien ausführen, ist kein
 * Signal: Eine Änderung daran fährt die ganze Stufe.
 */
const GLOBAL_SHARE = 0.5

/** In `lost` einer Messung: Beim Start eines Workers gingen Zahlen verloren. */
export const START = '(start)'

/**
 * Die Anfänge der Zeilen eines Skripts (Versatz je Zeile).
 * @param {string} text
 */
export function lineStarts(text) {
  const starts = [0]
  for (let index = 0; index < text.length; index++) if (text[index] === '\n') starts.push(index + 1)
  return starts
}

/**
 * Zeile und Spalte (ab 0) zu einem Versatz, für `SourceMap.findEntry` aus `node:module`.
 * @param {readonly number[]} starts aus `lineStarts`
 * @param {number} offset
 */
export function positionAt(starts, offset) {
  let low = 0
  let high = starts.length - 1
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if ((starts[middle] ?? 0) <= offset) low = middle
    else high = middle - 1
  }
  return { line: low, column: offset - (starts[low] ?? 0) }
}

/**
 * Der Pfad relativ zum Repository (`src/…`) zu einer Quelle aus einer Sourcemap, sonst `undefined`
 * (Pakete, Testbau, Fakes, virtuelle Module).
 * @param {string} mapDir Ordner der Sourcemap, absolut
 * @param {string} source Eintrag aus `sources`
 * @param {string} root Wurzel des Repositorys, absolut
 */
export function repoSource(mapDir, source, root) {
  const slash = (/** @type {string} */ path) => path.replace(/\\/g, '/')
  if (source.startsWith('\0') || /^[a-z]+:/i.test(source.replace(/^[A-Za-z]:/, ''))) return undefined
  const path = posix.relative(slash(root), posix.join(slash(mapDir), slash(source)))
  return path.startsWith('src/') ? path : undefined
}

/**
 * Die Anfänge der Funktionen, die seit der letzten Messung liefen (`Profiler.takePreciseCoverage` mit
 * `callCount`), ohne den Rumpf eines Skripts: Der lädt jedes gebündelte Modul und ist kein Signal.
 * @param {readonly { functionName: string, ranges: readonly { startOffset: number, count: number }[] }[]} functions
 */
export function executedOffsets(functions) {
  return functions.flatMap(({ functionName, ranges: [first] }) =>
    first && first.count > 0 && !(functionName === '' && first.startOffset === 0) ? [first.startOffset] : []
  )
}

/**
 * Die Argumente für tests/e2e/run.mjs in einem Messlauf: Gemessen wird die erste Stufe. Ohne `--stage` führe run.mjs
 * alle Stufen auf dem Messbau, auch `real`, `sprache` und `englisch`, die nichts zur Zuordnung beitragen.
 * @param {readonly string[]} args
 */
export function impactRunArgs(args) {
  return args.some((arg) => arg.startsWith('--stage=')) ? [...args] : ['--stage=fake', ...args]
}

const ImpactSchema = v.pipe(
  v.object({
    version: v.literal(1),
    commit: v.string(),
    specs: v.array(v.string()),
    global: v.array(v.string()),
    files: v.record(v.string(), v.array(v.pipe(v.number(), v.integer(), v.minValue(0))))
  }),
  v.check(({ specs, files }) => Object.values(files).every((indexes) => indexes.every((index) => index < specs.length)))
)

/**
 * @typedef {{ version: 1, commit: string, specs: readonly string[], global: readonly string[],
 *   files: Readonly<Record<string, readonly number[]>> }} Impact
 * @typedef {{ startup: readonly string[], specs: Readonly<Record<string, readonly string[]>>, lost?: readonly string[] }} ImpactRecord
 */

/**
 * Die Zuordnung aus gelesenem JSON, sonst `undefined`.
 * @param {unknown} data
 * @returns {Impact | undefined}
 */
export function readImpact(data) {
  const parsed = v.safeParse(ImpactSchema, data)
  return parsed.success ? parsed.output : undefined
}

/**
 * Die Zuordnung aus einer Datei (tests/e2e/impact.json); fehlt sie oder taugt sie nicht, `undefined`, und
 * `--affected` entscheidet allein nach der Tabelle.
 * @param {string} file
 * @returns {Impact | undefined}
 */
export function loadImpact(file) {
  try {
    return readImpact(JSON.parse(readFileSync(file, 'utf8')))
  } catch {
    return undefined
  }
}

/**
 * Führt die Messungen der Worker eines oder mehrerer Läufe zusammen. `global`: was beim ersten Start eines
 * Workers lief oder mindestens `share` der gemessenen Spec-Dateien ausführten; diese Dateien stehen nicht
 * mehr unter `files`. Spec-Dateien stehen in `files` als Index in `specs`. Eine Spec-Datei, bei der in irgendeiner
 * Messung Zahlen verloren gingen (`lost`, beim Start alle des Workers), fehlt in `specs` und gilt damit als
 * ungemessen: `--affected` nimmt sie zu jeder gemessenen Auswahl.
 * @param {readonly ImpactRecord[]} records
 * @param {{ commit: string, share?: number }} options
 * @returns {Impact}
 */
export function buildImpact(records, { commit, share = GLOBAL_SHARE }) {
  /** @type {Map<string, Set<string>>} */
  const bySpec = new Map()
  const startup = new Set()
  const lost = new Set()
  for (const record of records) {
    const all = record.lost?.includes(START)
    for (const spec of all ? Object.keys(record.specs) : (record.lost ?? [])) lost.add(spec)
  }
  for (const record of records) {
    record.startup.forEach((file) => startup.add(file))
    for (const [spec, files] of Object.entries(record.specs)) {
      const known = bySpec.get(spec) ?? new Set()
      files.forEach((file) => known.add(file))
      bySpec.set(spec, known)
    }
  }
  const specs = [...bySpec.keys()].filter((spec) => !lost.has(spec)).sort()
  /** @type {Map<string, number[]>} */
  const bySource = new Map()
  specs.forEach((spec, index) => {
    for (const file of bySpec.get(spec) ?? []) bySource.set(file, [...(bySource.get(file) ?? []), index])
  })
  const global = new Set(startup)
  for (const [file, indexes] of bySource) if (indexes.length >= share * specs.length) global.add(file)
  const files = Object.fromEntries(
    [...bySource].filter(([file]) => !global.has(file)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  )
  return { version: 1, commit, specs, global: [...global].sort(), files }
}

/**
 * Was die Messung zu einer Quelldatei sagt: `all` für Dateien, die jede Spec trägt, `files` mit den gemessenen
 * Spec-Dateien und jeder, die es seit der Messung neu gibt, `none` ohne Daten.
 * @param {Impact} impact
 * @param {string} path relativ zum Repository mit `/`
 * @param {readonly string[]} specs die Spec-Dateien der Stufe heute
 * @returns {{ kind: 'all' } | { kind: 'none' } | { kind: 'files', files: string[] }}
 */
export function impactSpecs(impact, path, specs) {
  if (impact.global.includes(path)) return { kind: 'all' }
  const indexes = Object.hasOwn(impact.files, path) ? impact.files[path] : undefined
  if (!indexes) return { kind: 'none' }
  const measured = new Set(indexes.map((index) => impact.specs[index]))
  const known = new Set(impact.specs)
  return { kind: 'files', files: specs.filter((spec) => measured.has(spec) || !known.has(spec)) }
}

/**
 * Wie gleich zwei Messungen sind: Dateien beider Läufe, wie viele davon dieselben Spec-Dateien haben, welche
 * nicht, und was nur in einem Lauf für alle gilt.
 * @param {Impact} first
 * @param {Impact} second
 */
export function compareImpact(first, second) {
  const named = (/** @type {Impact} */ impact, /** @type {string} */ file) =>
    (impact.files[file] ?? [])
      .map((index) => impact.specs[index])
      .sort()
      .join('\n')
  const files = [...new Set([...Object.keys(first.files), ...Object.keys(second.files)])].sort()
  const differing = files.filter((file) => named(first, file) !== named(second, file))
  return {
    files: files.length,
    same: files.length - differing.length,
    differing,
    globalOnlyFirst: first.global.filter((file) => !second.global.includes(file)),
    globalOnlySecond: second.global.filter((file) => !first.global.includes(file))
  }
}
