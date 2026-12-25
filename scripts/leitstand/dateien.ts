/**
 * Laufdateien lesen und schreiben. `lauf.json` gehört dem, der den Leitstand führt: Sie wird streng gelesen und als Ganzes
 * ersetzt, Reihenfolge und unbekannte Felder bleiben. Die Dateien der Fachbereiche liest `readDepartment` nachsichtig.
 */
import { randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { asObject } from '../../src/shared/util/as-object.ts'
import { TEXT } from './beschriftung.ts'
import { misnamedInDepartment } from './feldnamen.ts'
import { type Repository, safePath, safeRef } from './git.ts'
import { parseJson } from './json.ts'
import {
  type Department,
  type Entry,
  type Run,
  departmentSchema,
  readLenient,
  readStrict,
  runSchema,
  undatedSchema
} from './schema.ts'

/** Ein Fehler, den der Aufrufer selbst beheben kann; `befehle.ts` gibt ihn ohne Stapel aus. */
export class Refusal extends Error {}

/** `lauf.json` als rohes JSON zum Ändern und als geprüfter Stand zum Lesen. */
export interface RunFile {
  file: string
  raw: Record<string, unknown>
  run: Run
}

/** Die eine Laufdatei des Repositorys: `.scratch/<bereich>/factory/lauf.json`. */
export function findRun(root: string): string {
  const scratch = join(root, '.scratch')
  const found = (existsSync(scratch) ? readdirSync(scratch) : [])
    .map((area) => join(scratch, area, 'factory', 'lauf.json'))
    .filter((file) => existsSync(file))
  if (found.length === 1 && found[0]) return found[0]
  if (!found.length) throw new Refusal('Keine Laufdatei gefunden. Anlegen mit „neu“ oder nennen mit --lauf <datei>.')
  throw new Refusal(`Mehrere Laufdateien, nenne eine mit --lauf <datei>:\n${found.join('\n')}`)
}

function checked(raw: unknown, file: string): Run {
  const read = readStrict(runSchema, raw, basename(file))
  if ('problems' in read) throw new Refusal(read.problems.join('\n'))
  return read.ok
}

export function readRun(file: string): RunFile {
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    throw new Refusal(`${file} lässt sich nicht lesen`)
  }
  const read = parseJson(text)
  if (read.problem !== undefined) throw new Refusal(`${file} ist ${read.problem}`)
  return { file, raw: read.value as Record<string, unknown>, run: checked(read.value, file) }
}

/** Hinter einem symbolischen Link die Datei selbst: Sie wird ersetzt und gesperrt, der Link bleibt. */
const target = (file: string): string => (existsSync(file) ? realpathSync(file) : file)

const WAIT = 60_000
const codeOf = (error: unknown): unknown => (error as NodeJS.ErrnoException).code

/** Eine Sperre nennt ihren Prozess; gibt es ihn nicht mehr, wurde er abgebrochen. */
function abandoned(lock: string): boolean {
  try {
    const owner = Number(readFileSync(lock, 'utf8'))
    // Noch leer: Der andere hat sie eben erst angelegt.
    if (owner > 0) process.kill(owner, 0)
    return false
  } catch (error) {
    return codeOf(error) === 'ESRCH'
  }
}

function held(lock: string): boolean {
  try {
    writeFileSync(lock, `${process.pid}`, { flag: 'wx' })
    return true
  } catch (error) {
    if (codeOf(error) !== 'EEXIST') throw error
    if (abandoned(lock)) rmSync(lock, { force: true })
    return false
  }
}

/** Lesen, Ändern und Schreiben als Ganzes: Zwei Befehle zugleich kommen nacheinander dran, keine Änderung geht verloren. */
export function exclusive<T>(file: string, work: () => T): T {
  // Ohne Ordner gibt es nichts zu sperren; dass die Datei fehlt, sagt dann das Lesen.
  if (!existsSync(dirname(file))) return work()
  const lock = `${target(file)}.lock`
  const until = Date.now() + WAIT
  while (!held(lock)) {
    if (Date.now() > until) throw new Refusal(`${file} ist gesperrt. Läuft kein anderer Befehl, lösche ${lock}.`)
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25)
  }
  try {
    return work()
  } finally {
    rmSync(lock, { force: true })
  }
}

/** Prüft und schreibt in einem Zug: Wer gleichzeitig liest, sieht die alte oder die neue Datei, nie eine halbe. */
export function writeRun(path: string, raw: Record<string, unknown>): void {
  checked(raw, path)
  const file = target(path)
  mkdirSync(dirname(file), { recursive: true })
  const draft = `${file}.${randomUUID()}.tmp`
  try {
    writeFileSync(draft, `${JSON.stringify(raw, null, 2)}\n`, { flag: 'wx' })
    renameSync(draft, file)
  } finally {
    rmSync(draft, { force: true })
  }
}

/** Mehr Warnungen einer Datei helfen niemandem. */
const MOST = 5
const few = (warnings: string[]): string[] =>
  warnings.length > MOST ? [...warnings.slice(0, MOST), TEXT.warnings.more(warnings.length - MOST)] : warnings

/** Der Name in der Laufdatei ist nicht der, den Git kennt; „fehlt“ schickte den Leser auf die falsche Fährte. */
function wrongName(branch: string, file: string): string | undefined {
  if (!safeRef(branch)) return TEXT.problems.name(branch)
  return safePath(file) ? undefined : TEXT.problems.name(file)
}

/** Ohne lesbaren Zeitpunkt zählt der Rest der Datei weiter, sofern sie sonst etwas sagt. */
function readFields(json: unknown, name: string) {
  const dated = readLenient(departmentSchema, json, name)
  if (dated.value || !Object.keys(asObject(json)).some((key) => key !== 'updated')) return dated
  const { value, warnings } = readLenient(undatedSchema, json, name)
  const said = warnings.some((one) => one.startsWith(`${name}: updated:`))
  return { value, warnings: said ? warnings : [`${name}: updated: fehlt, ist aber nötig`, ...warnings] }
}

type Base = Pick<Department, 'id' | 'title'>
/** Die Datei von ihrem Branch, geprüft; `base` geht dem vor, was sie selbst über sich sagt. */
function departmentFile(base: Base, branch: string, file: string, read: Repository['read']): Department {
  const wrong = wrongName(branch, file)
  if (wrong) return { ...base, problem: wrong }
  const text = read(branch, file)
  if (text === undefined) return { ...base, problem: TEXT.problems.missing(branch) }
  const name = basename(file)
  const json = parseJson(text)
  if (json.problem !== undefined) return { ...base, problem: TEXT.problems.broken(branch, `${name}: ${json.problem}`) }
  const { value, warnings } = readFields(json.value, name)
  if (!value) return { ...base, problem: TEXT.problems.broken(branch, warnings.at(-1) ?? '') }
  return {
    ...value,
    ...base,
    problem: undefined,
    warnings: few([...misnamedInDepartment(json.value, name), ...warnings])
  }
}

/** Ein Fachbereich mit seinem Stand; ohne `branch` stehen seine Angaben in `lauf.json` selbst. */
export function readDepartment(entry: Entry, read: Repository['read']): Department {
  const { id, title, branch, file, updated } = entry
  const base = { id, title: title ?? id }
  // `problem` und `warnings` stellt nur dieser Leser fest, nie die Datei.
  if (!branch)
    return updated
      ? { ...entry, updated, ...base, problem: undefined, warnings: misnamedInDepartment(entry, 'lauf.json') }
      : { ...base, problem: TEXT.problems.empty }
  return file ? departmentFile(base, branch, file, read) : { ...base, problem: TEXT.problems.noFile }
}
