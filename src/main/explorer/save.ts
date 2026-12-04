/** Schreibt, was der Editor der Vorschau meldet, in eine Datei der Umgebung. */
import { constants } from 'node:fs'
import { lstat, open, realpath, type FileHandle } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { PREVIEW_TEXT_BYTES, type SaveResult } from '../../shared/explorer'
import { isInside } from '../folders'
import { resolveEntry } from './entries'
import { hashOf, readStart } from './preview'
import { writes } from './write-guard'

const BOM = [0xef, 0xbb, 0xbf]

const failed = (message: string): SaveResult => ({ ok: false, reason: 'failed', message })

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

const outsideProblem = 'Der Pfad liegt nicht in der Umgebung.'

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
      problem: exists
        ? 'Der Verweis führt zu einem Ziel außerhalb der Umgebung.'
        : 'Das Ziel des Verweises gibt es nicht.'
    }
  }
  if (typeof entry !== 'string') return { problem: 'Der Pfad ist ungültig.' }
  const full = join(environmentPath, entry)
  if (full === join(environmentPath) || !isInside(environmentPath, full)) {
    return { problem: outsideProblem }
  }
  try {
    const path = join(await realpath(dirname(full)), basename(full))
    if (!isInside(environmentPath, path)) return { problem: outsideProblem }
    try {
      await lstat(path)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { path, exists: false }
      throw error
    }
    // Es gibt den Eintrag, `resolveEntry` hat ihn aber abgelehnt.
    return { problem: outsideProblem }
  } catch {
    return { problem: 'Der Ordner dieser Datei gibt es nicht mehr.' }
  }
}

function describe(error: unknown): string {
  switch ((error as NodeJS.ErrnoException).code) {
    case 'EACCES':
    case 'EPERM':
      return 'Dafür fehlen die Rechte.'
    case 'EROFS':
      return 'Das Laufwerk ist nur lesbar.'
    case 'ENOSPC':
      return 'Es ist kein Speicherplatz mehr frei.'
    case 'EISDIR':
      return 'Das ist ein Ordner.'
    case 'EEXIST':
      return 'Die Datei gibt es inzwischen.'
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
): Promise<SaveResult> {
  if (typeof text !== 'string' || (expectedHash !== null && typeof expectedHash !== 'string')) {
    return failed('Die Eingabe ist ungültig.')
  }
  const where = await whereToWrite(environmentPath, entry)
  if ('problem' in where) return failed(where.problem)

  writes.begin()
  let file: FileHandle | undefined
  try {
    const opened = await openForWriting(where.path, where.exists)
    file = opened.file
    if (!(await file.stat()).isFile()) return failed('Das ist keine normale Datei.')
    // Eine neue Datei ist leer: Dann gibt es nichts zu vergleichen.
    const current = opened.created ? undefined : await readStart(file, PREVIEW_TEXT_BYTES + 1)
    if (current && overwrite !== true && hashOf(current) !== expectedHash) {
      return { ok: false, reason: 'changed', message: 'Die Datei wurde außerhalb geändert.' }
    }
    const bytes = encodeLike(text, current?.length ? current : undefined)
    if (bytes.length > PREVIEW_TEXT_BYTES) {
      return failed('Die Datei wäre größer als 1 MB. So große Dateien bearbeitet die App nicht.')
    }
    await file.truncate(0)
    await file.writeFile(bytes)
    return { ok: true, hash: hashOf(bytes) }
  } catch (error) {
    return failed(describe(error))
  } finally {
    await file?.close().catch(() => undefined)
    writes.end()
  }
}
