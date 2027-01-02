/** JSON-Dateien lesen und die eigenen der App schreiben. */
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/**
 * `undefined`, wenn es die Datei nicht gibt oder sie kein JSON enthält.
 * Nicht lesbar heißt nicht leer: Dann schlägt der Aufruf fehl, sonst würde der
 * Inhalt überschrieben.
 */
export function readJsonFile(file: string): unknown {
  return readJsonFileChecked(file).value
}

/** Meldet beschädigte Dateien und ihre Größe. Mit `strictUtf8` zählen ungültige UTF-8-Bytes als beschädigt. */
export function readJsonFileChecked(
  file: string,
  { strictUtf8 = false } = {}
): { value: unknown; corrupt: boolean; bytes: number } {
  let stored: Buffer
  try {
    stored = readFileSync(file)
  } catch (error) {
    // ENOTDIR: Ein Teil des Pfads ist eine Datei, also gibt es diese nicht. Windows
    // meldet das als ENOENT, macOS und Linux als ENOTDIR.
    const { code } = error as NodeJS.ErrnoException
    if (code === 'ENOENT' || code === 'ENOTDIR') return { value: undefined, corrupt: false, bytes: 0 }
    throw error
  }
  return { ...parseJsonContent(strictUtf8 ? stored : stored.toString('utf8')), bytes: stored.length }
}

/** Prüft bei Rohdaten auch UTF-8. So lässt sich exakt der gelesene Stand vor einer Sicherung beurteilen. */
export function parseJsonContent(content: string | Buffer): { value: unknown; corrupt: boolean } {
  try {
    const text =
      typeof content === 'string' ? content : new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(content)
    return { value: JSON.parse(text.replace(LEADING_BOM, '')), corrupt: false }
  } catch {
    return { value: undefined, corrupt: true }
  }
}

/**
 * Manche Editoren unter Windows speichern mit BOM; `JSON.parse` lehnt es ab. Eigene
 * Regel statt `stripBom` (`shared/text-shape.ts`), weil diese Datei auch allein als Skript läuft.
 */
const LEADING_BOM = /^\uFEFF/

/** Zählt die Entwürfe dieses Prozesses. */
let drafts = 0

interface WriteOptions {
  retryBusy?: boolean
  compact?: boolean
  privateFile?: boolean
  beforeReplace?: () => void
}

// Synchron, damit sich zwei Änderungen nicht überholen.
/**
 * `retryBusy`: Unter Windows (und nur dort) wartet das Ersetzen, solange ein
 * anderer Prozess die Datei hält; anderswo sind `EPERM` und `EACCES` echte Absagen.
 * Die Wahl trifft der Aufrufer (`adapters/app-data/index.ts`), weil diese Datei
 * auch ohne den Rest der App als Skript läuft.
 * `compact`: ohne Einrückung, für Dateien, die groß werden und die niemand von Hand liest.
 * `beforeReplace` läuft, wenn der Entwurf auf der Platte liegt; wirft es, bleibt das Original und der Entwurf geht weg.
 * Zurück kommt die Größe der Datei in Byte.
 */
export function writeJsonFile(file: string, value: unknown, options?: WriteOptions): number {
  return writeJsonFiles([[file, value]], options)
}

/**
 * Mehrere Dateien, die zusammengehören: Erst liegen alle Entwürfe auf der Platte, dann ersetzen sie die Originale direkt
 * nacheinander. Scheitert ein Entwurf oder `beforeReplace`, ändert sich keine. Zurück kommt die Größe aller in Byte.
 */
export function writeJsonFiles(
  files: readonly (readonly [file: string, value: unknown])[],
  { retryBusy = false, compact = false, privateFile = false, beforeReplace }: WriteOptions = {}
): number {
  // Erst daneben schreiben: Ein Abbruch lässt die alte Datei heil. Der Name ist
  // je Prozess und Aufruf eindeutig, damit zwei Schreiber sich den Entwurf
  // nicht gegenseitig wegnehmen.
  const all = files.map(([file, value]) => ({ file, value, draft: `${file}.${process.pid}.${++drafts}.tmp` }))
  let size = 0
  try {
    // `flush`: Der Entwurf liegt auf der Platte, bevor er das Original ersetzt; sonst kann die Datei
    // nach einem Stromausfall leer sein.
    for (const { file, value, draft } of all) {
      mkdirSync(dirname(file), { recursive: true })
      const content = Buffer.from(compact ? JSON.stringify(value) : JSON.stringify(value, null, 2))
      writeFileSync(draft, content, { flush: true, ...(privateFile && { mode: 0o600, flag: 'wx' }) })
      size += content.length
    }
    beforeReplace?.()
    for (const { file, draft } of all) replaceWith(draft, file, retryBusy)
    return size
  } catch (error) {
    for (const { draft } of all) rmSync(draft, { force: true })
    throw error
  }
}

/** Ein Entwurf von `writeJsonFiles` mit dem Prozess, der ihn schrieb. */
const DRAFT = /\.json\.(\d+)\.\d+\.tmp$/
/** So lange schreibt niemand; danach gehört die Nummer eines laufenden Prozesses einem anderen. */
const LEFT_MS = 60 * 60 * 1000

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== 'ESRCH'
  }
}

/** Entfernt die Entwürfe, die ein Absturz in diesem Ordner liegen ließ (remote-control/382); was nicht geht, bleibt. */
export function removeLeftDrafts(folder: string): void {
  try {
    for (const name of readdirSync(folder)) {
      const pid = DRAFT.exec(name)?.[1]
      if (pid === undefined) continue
      const path = join(folder, name)
      if (!isRunning(Number(pid)) || Date.now() - statSync(path).mtimeMs > LEFT_MS) rmSync(path, { force: true })
    }
  } catch {
    // Beim nächsten Start wieder.
  }
}

/** Unter Windows schlägt `rename` fehl, solange ein anderer Prozess dieselbe Datei ersetzt; nur dort wird gewartet. */
const BUSY = new Set(['EPERM', 'EACCES', 'EBUSY'])
const RENAME_TRIES = 50
const RENAME_PAUSE_MS = 5
const pause = new Int32Array(new SharedArrayBuffer(4))

export function replaceWith(draft: string, file: string, retryBusy: boolean): void {
  for (let attempt = 1; ; attempt += 1) {
    try {
      renameSync(draft, file)
      return
    } catch (error) {
      if (attempt >= RENAME_TRIES || !retryBusy || !BUSY.has((error as NodeJS.ErrnoException).code ?? '')) throw error
      // Synchron warten: Die Reihenfolge der Änderungen bleibt so erhalten.
      Atomics.wait(pause, 0, 0, RENAME_PAUSE_MS)
    }
  }
}
