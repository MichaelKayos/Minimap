/** Schreibt, was der Editor der Vorschau meldet, in eine Datei der Umgebung. */
import { constants } from 'node:fs'
import type { FileHandle } from 'node:fs/promises'
import { PREVIEW_TEXT_BYTES, type FileSaveResult } from '../../shared/explorer'
import { messages } from '../../shared/i18n/current'
import { editorShape, type LineEnding } from '../../shared/text-shape'
import { sha1OfBytes, readStart } from './preview'
import { openNoFollow } from '../adapters/node-files/no-follow'
import { environmentFiles as files, writes } from '../adapters/node-files/text-files'

const failed = (message: string): FileSaveResult => ({ ok: false, reason: 'failed', message })

/** Der erste Zeilenumbruch gibt vor, welcher gilt. Ohne einen: LF (`editorShape`). */
export const lineEndingOf = (text: string): LineEnding => editorShape.shapeOf(text).eol

/**
 * Der Text des Editors hat immer LF. In der Datei gilt, was sie bisher hatte:
 * Zeilenende und BOM. Eine neue Datei bekommt LF ohne BOM.
 */
export function encodeLike(text: string, current: Uint8Array | undefined): Buffer {
  const shape = current ? editorShape.shapeOf(new TextDecoder('utf-8', { ignoreBOM: true }).decode(current)) : { bom: false, eol: '\n' as const }
  return Buffer.from(editorShape.reshape(text, shape), 'utf8')
}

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
    default:
      return error instanceof Error ? error.message : String(error)
  }
}

async function openForWriting(
  path: string,
  exists: boolean
): Promise<{ file: FileHandle; created: boolean }> {
  if (exists) {
    try {
      // Ohne `O_NONBLOCK` wartete das Öffnen einer Pipe auf einen Leser.
      const file = await openNoFollow(path, constants.O_RDWR | (constants.O_NONBLOCK ?? 0))
      return { file, created: false }
    } catch (error) {
      // Inzwischen gelöscht: Dann legt die App sie neu an.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }
  // `O_EXCL`: Folgte die App einem Verweis, der inzwischen dort liegt, würde sie nach außen schreiben.
  const file = await openNoFollow(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL, 0o644)
  return { file, created: true }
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

  writes.begin()
  let file: FileHandle | undefined
  try {
    const opened = await openForWriting(where.path, where.exists)
    file = opened.file
    if (!(await file.stat()).isFile()) return failed(messages().failures.save.notAFile)
    // Eine neue Datei ist leer: Dann gibt es nichts zu vergleichen.
    const current = opened.created ? undefined : await readStart(file, PREVIEW_TEXT_BYTES + 1)
    if (current && overwrite !== true && sha1OfBytes(current) !== expectedHash) {
      return { ok: false, reason: 'changed', message: messages().failures.save.changed }
    }
    const bytes = encodeLike(text, current?.length ? current : undefined)
    if (bytes.length > PREVIEW_TEXT_BYTES) {
      return failed(messages().failures.save.tooLarge)
    }
    await file.truncate(0)
    await file.writeFile(bytes)
    return { ok: true, hash: sha1OfBytes(bytes) }
  } catch (error) {
    return failed(describe(error))
  } finally {
    await file?.close().catch(() => undefined)
    writes.end()
  }
}
