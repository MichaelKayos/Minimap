/**
 * Schreibt, was der Editor der Vorschau meldet, in eine Datei der Umgebung:
 * über `writeText` des Datei-Ports, also über eine Temp-Datei, die die Datei
 * ersetzt. Die Datei ist zu jedem Zeitpunkt der alte oder der neue Stand. Ein
 * harter Verweis auf sie zeigt danach auf den alten Stand (dateien/25).
 */
import { PREVIEW_TEXT_BYTES, type FileSaveResult } from '../../shared/explorer'
import { messages } from '../../shared/i18n/current'
import { editorShape, encodeLike, type LineEnding } from '../../shared/text-shape'
import { sha1OfBytes } from './preview'
import { environmentFilesPort } from '../environment-files'
import type { FileReason, WriteExpectation } from '../ports/environment-files'

const failed = (message: string): FileSaveResult => ({ ok: false, reason: 'failed', message })

/** Der erste Zeilenumbruch gibt vor, welcher gilt. Ohne einen: LF (`editorShape`). */
export const lineEndingOf = (text: string): LineEnding => editorShape.shapeOf(text).eol

type Where = { exists: boolean } | { problem: string }

/**
 * Ob die Datei da ist. Wie beim Lesen zählt das aufgelöste Ziel, und es muss in
 * der Umgebung liegen. Eine Datei, die es nicht mehr gibt, legt die App an
 * ihrem Pfad neu an, wenn ihr Ordner noch da ist.
 */
async function whereToWrite(environmentPath: string, entry: string): Promise<Where> {
  const text = messages().failures.save
  const found = await environmentFilesPort().resolve(environmentPath, entry)
  switch (found.kind) {
    case 'entry':
      return { exists: true }
    case 'link':
      return { problem: found.to === 'outside' ? text.linkOutside : text.linkMissing }
    case 'absent':
      return { exists: false }
    case 'outside':
      return { problem: text.outside }
    case 'unreachable':
      return { problem: text.folderGone }
  }
}

type SaveTexts = ReturnType<typeof messages>['failures']['save']

/** Die Meldung zu einem Grund, aus dem das Schreiben nicht ging; ohne eigene Meldung `notSaved`. */
const problemTexts: Partial<Record<FileReason, (text: SaveTexts) => string>> = {
  missing: (text) => text.folderGone,
  'not-a-file': (text) => text.notAFile,
  outside: (text) => text.outside,
  locked: (text) => text.noPermission,
  denied: (text) => text.noPermission,
  'no-space': (text) => text.diskFull,
  'read-only': (text) => text.readOnly,
  exists: (text) => text.existsNow
}

function problemOf(reason: FileReason): string {
  const text = messages().failures.save
  return problemTexts[reason]?.(text) ?? text.notSaved
}

/** Die Datei, wie sie jetzt ist: ihre Bytes bis eins über `PREVIEW_TEXT_BYTES` mit ihrer `version`, `absent` oder ein Grund, nicht zu schreiben. */
async function currentOf(environmentPath: string, entry: string, exists: boolean): Promise<Current | 'absent' | { problem: string }> {
  if (!exists) return 'absent'
  const read = await environmentFilesPort().readBytes(environmentPath, entry, PREVIEW_TEXT_BYTES + 1, { mode: 'start' })
  if (!('reason' in read)) return { bytes: read.data, version: read.version }
  switch (read.reason) {
    case 'missing':
      return 'absent'
    case 'not-a-file':
      return { problem: (await environmentFilesPort().kind(environmentPath, entry)) === 'folder' ? messages().failures.save.isFolder : messages().failures.save.notAFile }
    case 'outside':
    case 'too-large':
    case 'failed':
      return { problem: messages().failures.save.noPermission }
  }
}

/** Die Datei vor dem Schreiben: ihre Bytes vom Anfang und, wenn das die ganze Datei ist, ihre `version`. */
interface Current {
  bytes: Uint8Array
  version: string | undefined
}

/**
 * Unter welcher Bedingung `writeText` ersetzt. Der SHA-1 des Editors sagt nur,
 * welchen Stand er geladen hat; die Bedingung ist die `version` der ganzen
 * Datei, die `writeText` vor dem Umbenennen noch einmal prüft. Größer als
 * `PREVIEW_TEXT_BYTES` hat der Editor sie nie ganz geladen.
 */
function expectationOf(current: Current | 'absent', expectedHash: string | null, overwrite: boolean): WriteExpectation | 'changed' {
  if (current === 'absent') return 'absent'
  if (overwrite) return 'any'
  if (current.version === undefined || current.bytes.length > PREVIEW_TEXT_BYTES || sha1OfBytes(current.bytes) !== expectedHash) return 'changed'
  return { version: current.version }
}

/** Darf die App die vorhandene Datei ändern? Umbenennen fragt nicht nach den Rechten der Datei, nur nach denen ihres Ordners. */
async function mayChange(environmentPath: string, entry: string): Promise<boolean> {
  const found = await environmentFilesPort().stat(environmentPath, entry)
  return !('reason' in found) && found.writable
}

/**
 * Der Pfad und der Text kommen aus der Oberfläche. `expectedHash` ist der Stand,
 * den der Editor geladen hat, `null`: Es sollte keine Datei da sein. Ist die
 * Datei jetzt anders, schreibt die App nur mit `overwrite`. Fehlt sie, entsteht
 * sie neu.
 */
export async function saveFile(
  environmentPath: string,
  entry: unknown,
  text: unknown,
  expectedHash: unknown,
  overwrite: unknown
): Promise<FileSaveResult> {
  if (typeof text !== 'string' || (expectedHash !== null && typeof expectedHash !== 'string')) {
    return failed(messages().failures.save.invalidInput)
  }
  if (typeof entry !== 'string') return failed(messages().failures.save.invalidPath)
  const where = await whereToWrite(environmentPath, entry)
  if ('problem' in where) return failed(where.problem)
  const current = await currentOf(environmentPath, entry, where.exists)
  if (typeof current === 'object' && 'problem' in current) return failed(current.problem)
  const expect = expectationOf(current, expectedHash, overwrite === true)
  if (expect === 'changed') return { ok: false, reason: 'changed', message: messages().failures.save.changed }
  // Eine leere Datei gibt keine Form vor.
  const shaped = encodeLike(text, current !== 'absent' && current.bytes.length ? current.bytes : undefined)
  const bytes = Buffer.from(shaped, 'utf8')
  if (bytes.length > PREVIEW_TEXT_BYTES) return failed(messages().failures.save.tooLarge)
  if (current !== 'absent' && !(await mayChange(environmentPath, entry))) return failed(messages().failures.save.noPermission)
  const written = await environmentFilesPort().writeText(environmentPath, entry, shaped, expect)
  if ('version' in written) return { ok: true, hash: sha1OfBytes(bytes) }
  if (written.reason === 'changed') return { ok: false, reason: 'changed', message: messages().failures.save.changed }
  return failed(problemOf(written.reason))
}
