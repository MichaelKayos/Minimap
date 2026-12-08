/** Schreibt, was der Editor der Vorschau meldet, in eine Datei der Umgebung. */
import { constants } from 'node:fs'
import { lstat, open, realpath, type FileHandle } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { PREVIEW_TEXT_BYTES, type FileSaveResult } from '../../shared/explorer'
import { messages } from '../../shared/i18n/current'
import { isInside } from '../folders'
import { resolveEntry } from './entries'
import { sha1OfBytes, readStart } from './preview'
import { writes } from '../adapters/node-files/text-files'

const BOM = [0xef, 0xbb, 0xbf]

const failed = (message: string): FileSaveResult => ({ ok: false, reason: 'failed', message })

/** Der erste Zeilenumbruch gibt vor, welcher gilt. Ohne einen: LF. */
export function lineEndingOf(text: string): '\n' | '\r\n' | '\r' {
  const found = /\r\n|\n|\r/.exec(text)
  return (found?.[0] as '\n' | '\r\n' | '\r' | undefined) ?? '\n'
}

/**
 * Der Text des Editors hat immer LF. In der Datei gilt, was sie bisher hatte:
 * Zeilenende und BOM. Eine neue Datei bekommt LF ohne BOM.
 */
export function encodeLike(text: string, current: Uint8Array | undefined): Buffer {
  const hasBom = !!current && BOM.every((byte, index) => current[index] === byte)
  const ending = current ? lineEndingOf(new TextDecoder().decode(current)) : '\n'
  const body = text.replace(/\r\n?/g, '\n').replaceAll('\n', ending)
  return Buffer.from((hasBom ? '﻿' : '') + body, 'utf8')
}

type Where = { path: string; exists: boolean } | { problem: string }

/**
 * Wo die Datei liegt. Wie beim Lesen zählt das aufgelöste Ziel, und es muss in
 * der Umgebung liegen. Eine Datei, die es nicht mehr gibt, legt die App an
 * ihrem Pfad neu an, wenn ihr Ordner noch da ist.
 */
async function whereToWrite(environmentPath: string, entry: unknown): Promise<Where> {
  const found = await resolveEntry(environmentPath, entry)
  if (found?.target) return { path: found.target, exists: true }
  if (found) {
    const exists = await realpath(found.path).catch(() => undefined)
    return {
      problem: exists ? messages().failures.save.linkOutside : messages().failures.save.linkMissing
    }
  }
  if (typeof entry !== 'string') return { problem: messages().failures.save.invalidPath }
  const full = join(environmentPath, entry)
  if (full === join(environmentPath) || !isInside(environmentPath, full)) {
    return { problem: messages().failures.save.outside }
  }
  try {
    const path = join(await realpath(dirname(full)), basename(full))
    if (!isInside(environmentPath, path)) return { problem: messages().failures.save.outside }
    try {
      await lstat(path)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { path, exists: false }
      throw error
    }
    // Es gibt den Eintrag, `resolveEntry` hat ihn aber abgelehnt.
    return { problem: messages().failures.save.outside }
  } catch {
    return { problem: messages().failures.save.folderGone }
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
  const nofollow = constants.O_NOFOLLOW
  if (exists) {
    try {
      // Ohne `O_NONBLOCK` wartete das Öffnen einer Pipe auf einen Leser.
      const file = await open(path, constants.O_RDWR | nofollow | constants.O_NONBLOCK)
      return { file, created: false }
    } catch (error) {
      // Inzwischen gelöscht: Dann legt die App sie neu an.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }
  // `O_EXCL`: Folgte die App einem Verweis, der inzwischen dort liegt, würde sie nach außen schreiben.
  const file = await open(
    path,
    constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | nofollow,
    0o644
  )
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
