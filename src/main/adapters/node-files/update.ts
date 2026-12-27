/**
 * `update` des Datei-Ports aus `readText` und `writeText` desselben Ports
 * (architecture/90): lesen, Bedingung prüfen, rechnen, gegen den gelesenen Stand
 * schreiben, und bei einer Änderung von außen mit dem neuen Stand von vorn.
 * Kennt kein `node:fs`: Jeder Adapter, der `readText` und `writeText` richtig
 * umsetzt, bekommt so dasselbe `update` (auch `memoryFiles` in den Tests).
 * Eine schreibgeschützte Datei lehnt es mit `read-only` ab, bevor `change` läuft.
 * Die Reihenfolge je Eintrag hält der Adapter (`text-files.ts`).
 */
import type { AbsolutePath, EntryPath } from '../../../shared/brands'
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

/** Für eine fehlende Datei: Darf sie entstehen (`undefined`), oder was `update` antwortet. */
function whenMissing({ expect, create }: UpdateOptions): { found: undefined } | Refused {
  if (create || expect === 'absent') return { found: undefined }
  // Fehlt die Datei, ist das gegen einen gelesenen Stand eine Änderung.
  return { reason: typeof expect === 'object' ? 'changed' : 'missing' }
}

/** Ob der gelesene Stand zu `expect` passt; sonst die Antwort. */
function mismatch(expect: UpdateOptions['expect'], read: TextVersion): Refused | undefined {
  if (expect === 'absent') return { reason: 'exists' }
  return typeof expect === 'object' && read.version !== expect.version ? { reason: 'changed' } : undefined
}

/** Der gelesene Stand (`undefined`: Die Datei fehlt und darf entstehen), oder warum `change` nicht läuft. */
async function currentOf(
  files: Pick<EnvironmentFiles, 'readText'>,
  environment: AbsolutePath,
  entry: EntryPath,
  options: UpdateOptions
): Promise<{ found: TextVersion | undefined } | Refused> {
  const limit = options.maxBytes === undefined ? {} : { maxBytes: options.maxBytes }
  const read = await files.readText(environment, entry, limit)
  if ('reason' in read) return read.reason === 'missing' ? whenMissing(options) : read
  return mismatch(options.expect, read) ?? { found: read }
}

/** `read-only`, wenn die Datei selbst schreibgeschützt ist (ein Ersetzen über den Ordner ginge sonst durch). */
async function protectedFile(
  files: Pick<EnvironmentFiles, 'stat'>,
  environment: AbsolutePath,
  entry: EntryPath
): Promise<Refused<'read-only'> | undefined> {
  const found = await files.stat(environment, entry)
  return 'reason' in found || found.writable ? undefined : { reason: 'read-only' }
}

/** Ohne neuen Text: der gelesene Stand, oder für eine fehlende Datei `missing` (nichts angelegt). */
const unchanged = (found: TextVersion | undefined): UpdateResult =>
  found ? { ...found, written: false } : { reason: 'missing' }

/** Schreibt `next` gegen den gelesenen Stand. `again`: Die Datei änderte sich dazwischen oder entstand. */
async function writeNext(
  files: Pick<EnvironmentFiles, 'writeText'>,
  environment: AbsolutePath,
  entry: EntryPath,
  found: TextVersion | undefined,
  next: string
): Promise<UpdateResult | 'again'> {
  const written = await files.writeText(environment, entry, next, found ? { version: found.version } : 'absent')
  if ('version' in written) return { text: next, version: written.version, written: true }
  // Der nächste Versuch liest den neuen Stand und prüft `expect` neu.
  return written.reason === 'changed' || written.reason === 'exists' ? 'again' : written
}

/** Ein Versuch: lesen, rechnen, schreiben. */
async function attempt(
  files: Pick<EnvironmentFiles, 'readText' | 'writeText' | 'stat'>,
  environment: AbsolutePath,
  entry: EntryPath,
  change: UpdateChange,
  options: UpdateOptions
): Promise<UpdateResult | 'again'> {
  const current = await currentOf(files, environment, entry, options)
  if ('reason' in current) return current
  const { found } = current
  if (found) {
    const refused = await protectedFile(files, environment, entry)
    if (refused) return refused
  }
  const next = await change(found?.text, found?.version)
  return next === undefined || next === found?.text
    ? unchanged(found)
    : writeNext(files, environment, entry, found, next)
}

/** Siehe `EnvironmentFiles.update`; ohne Sperre, die hält der Aufrufer. */
export async function updateText(
  files: Pick<EnvironmentFiles, 'readText' | 'writeText' | 'stat'>,
  environment: AbsolutePath,
  entry: EntryPath,
  change: UpdateChange<string>,
  options: UpdateOptions = {}
): Promise<UpdateResult> {
  for (let tries = 0; tries < UPDATE_TRIES; tries++) {
    // `undefined` nur mit `create` oder `'absent'`; dann nimmt `change` es an (die zweite Form im Port).
    const result = await attempt(files, environment, entry, change as UpdateChange, options)
    if (result !== 'again') return result
  }
  return { reason: 'changed' }
}
