/**
 * `update` des Datei-Ports aus `readText` und `writeText` desselben Ports
 * (technik/166): lesen, Bedingung prüfen, rechnen, gegen den gelesenen Stand
 * schreiben, und bei einer Änderung von außen mit dem neuen Stand von vorn.
 * Kennt kein `node:fs`: Jeder Adapter, der `readText` und `writeText` richtig
 * umsetzt, bekommt so dasselbe `update` (auch `memoryFiles` in den Tests).
 * Die Reihenfolge je Eintrag hält der Adapter (`text-files.ts`).
 */
import type {
  EnvironmentFiles,
  Refused,
  TextVersion,
  UpdateChange,
  UpdateOptions,
  UpdateResult
} from '../../ports/environment-files'

/** So oft beginnt `update` von vorn, wenn sich die Datei zwischen Lesen und Ersetzen ändert. */
const UPDATE_TRIES = 3

/** Der gelesene Stand (`undefined`: Die Datei fehlt und darf entstehen), oder warum `change` nicht läuft. */
async function currentOf(
  files: Pick<EnvironmentFiles, 'readText'>,
  environment: string,
  entry: string,
  options: UpdateOptions
): Promise<{ found: TextVersion | undefined } | Refused> {
  const { expect, create } = options
  const read = await files.readText(
    environment,
    entry,
    options.maxBytes === undefined ? {} : { maxBytes: options.maxBytes }
  )
  if ('reason' in read) {
    if (read.reason !== 'missing') return read
    // Fehlt die Datei, ist das gegen einen gelesenen Stand eine Änderung.
    if (typeof expect === 'object') return { reason: 'changed' }
    return create || expect === 'absent' ? { found: undefined } : read
  }
  if (expect === 'absent') return { reason: 'exists' }
  if (typeof expect === 'object' && read.version !== expect.version) return { reason: 'changed' }
  return { found: read }
}

/** Siehe `EnvironmentFiles.update`; ohne Sperre, die hält der Aufrufer. */
export async function updateText(
  files: Pick<EnvironmentFiles, 'readText' | 'writeText'>,
  environment: string,
  entry: string,
  change: UpdateChange<string>,
  options: UpdateOptions = {}
): Promise<UpdateResult> {
  for (let attempt = 0; attempt < UPDATE_TRIES; attempt++) {
    const current = await currentOf(files, environment, entry, options)
    if ('reason' in current) return current
    const { found } = current
    // `undefined` nur mit `create` oder `'absent'`; dann nimmt `change` es an (die zweite Form im Port).
    const next = await (change as UpdateChange)(found?.text, found?.version)
    if (next === undefined || next === found?.text) return found ? { ...found, written: false } : { reason: 'missing' }
    const written = await files.writeText(environment, entry, next, found ? { version: found.version } : 'absent')
    if ('version' in written) return { text: next, version: written.version, written: true }
    // Geändert oder inzwischen angelegt: Der nächste Versuch liest den neuen Stand und prüft `expect` neu.
    if (written.reason !== 'changed' && written.reason !== 'exists') return written
  }
  return { reason: 'changed' }
}
