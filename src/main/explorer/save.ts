/**
 * Schreibt, was der Editor der Vorschau meldet, in eine Datei der Umgebung:
 * über `writeText` des Datei-Ports, also über eine Temp-Datei, die die Datei
 * ersetzt. Die Datei ist zu jedem Zeitpunkt der alte oder der neue Stand. Ein
 * harter Verweis auf sie zeigt danach auf den alten Stand (dateien/25).
 */
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { access } from 'node:fs/promises'
import { PREVIEW_TEXT_BYTES, type FileSaveResult } from '../../shared/explorer'
import { messages } from '../../shared/i18n/current'
import { editorShape, encodeLike, type LineEnding } from '../../shared/text-shape'
import { sha1OfBytes } from './preview'
import { environmentFiles as files } from '../adapters/node-files/text-files'
import type { ReadResult, TargetExpectation } from '../ports/environment-files'

const failed = (message: string): FileSaveResult => ({ ok: false, reason: 'failed', message })

/** Der erste Zeilenumbruch gibt vor, welcher gilt. Ohne einen: LF (`editorShape`). */
export const lineEndingOf = (text: string): LineEnding => editorShape.shapeOf(text).eol

type Where = { path: string; exists: boolean } | { problem: string }

/**
 * Wo die Datei liegt. Wie beim Lesen zählt das aufgelöste Ziel, und es muss in
 * der Umgebung liegen. Eine Datei, die es nicht mehr gibt, legt die App an
 * ihrem Pfad neu an, wenn ihr Ordner noch da ist.
 */
async function whereToWrite(environmentPath: string, entry: unknown): Promise<Where> {
  if (typeof entry !== 'string') return { problem: messages().failures.save.invalidPath }
  const text = messages().failures.save
  const found = await files.resolve(environmentPath, entry)
  switch (found.kind) {
    case 'entry':
      return { path: found.target, exists: true }
    case 'link':
      return { problem: found.to === 'outside' ? text.linkOutside : text.linkMissing }
    case 'absent':
      return { path: found.path, exists: false }
    case 'outside':
      return { problem: text.outside }
    case 'unreachable':
      return { problem: text.folderGone }
  }
}

function describe(error: unknown): string {
  const text = messages().failures.save
  switch ((error as NodeJS.ErrnoException).code) {
    case 'EACCES':
    case 'EPERM':
      return text.noPermission
    case 'EROFS':
      return text.readOnly
    case 'ENOSPC':
      return text.diskFull
    case 'EISDIR':
      return text.isFolder
    case 'EEXIST':
      return text.existsNow
    case undefined:
    default:
      return error instanceof Error ? error.message : String(error)
  }
}

/** Die Datei, wie sie jetzt ist: ihre Bytes bis eins über `PREVIEW_TEXT_BYTES`, `absent` oder ein Grund, nicht zu schreiben. */
async function currentOf(path: string, exists: boolean): Promise<Uint8Array | 'absent' | { problem: string }> {
  const read: ReadResult = exists ? await files.readBytes(path, PREVIEW_TEXT_BYTES + 1, { mode: 'start' }) : { kind: 'missing' }
  const text = messages().failures.save
  switch (read.kind) {
    case 'bytes':
      return read.data
    case 'missing':
      return 'absent'
    case 'folder':
      return { problem: text.isFolder }
    case 'notFile':
      return { problem: text.notAFile }
    case 'tooLarge':
    case 'unreadable':
    default:
      return { problem: text.noPermission }
  }
}

/**
 * Unter welcher Bedingung `writeText` ersetzt. Der SHA-1 des Editors sagt nur,
 * welchen Stand er geladen hat; die Bedingung ist der SHA-256 der ganzen
 * Datei, den `writeText` vor dem Umbenennen noch einmal prüft. Größer als
 * `PREVIEW_TEXT_BYTES` hat der Editor sie nie ganz geladen.
 */
function expectationOf(current: Uint8Array | 'absent', expectedHash: string | null, overwrite: boolean): TargetExpectation | 'changed' {
  if (current === 'absent') return 'absent'
  if (overwrite) return 'any'
  const whole = current.length <= PREVIEW_TEXT_BYTES
  if (!whole || sha1OfBytes(current) !== expectedHash) return 'changed'
  return { sha256: createHash('sha256').update(current).digest('hex') }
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
  const where = await whereToWrite(environmentPath, entry)
  if ('problem' in where) return failed(where.problem)
  try {
    const current = await currentOf(where.path, where.exists)
    if (typeof current === 'object' && 'problem' in current) return failed(current.problem)
    const expect = expectationOf(current, expectedHash, overwrite === true)
    if (expect === 'changed') return { ok: false, reason: 'changed', message: messages().failures.save.changed }
    // Eine leere Datei gibt keine Form vor.
    const shaped = encodeLike(text, current !== 'absent' && current.length ? current : undefined)
    const bytes = Buffer.from(shaped, 'utf8')
    if (bytes.length > PREVIEW_TEXT_BYTES) return failed(messages().failures.save.tooLarge)
    // Umbenennen fragt nicht nach den Rechten der Datei, nur nach denen ihres Ordners.
    if (current !== 'absent') await access(where.path, constants.W_OK)
    switch (await files.writeTextAt(where.path, shaped, expect)) {
      case 'saved':
        return { ok: true, hash: sha1OfBytes(bytes) }
      case 'changed':
        return { ok: false, reason: 'changed', message: messages().failures.save.changed }
      case 'exists':
        return failed(messages().failures.save.existsNow)
    }
  } catch (error) {
    return failed(describe(error))
  }
}
