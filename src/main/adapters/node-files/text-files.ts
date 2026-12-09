/**
 * Adapter zum Port „Dateien der Umgebung“ (`ports/environment-files.ts`) mit
 * `node:fs`. Einträge der Umgebung in `entries.ts`, Auflösen in `resolve.ts`,
 * Lesen in `read.ts`, Schreiben in `write.ts`; `environmentFiles` fasst alles
 * zusammen.
 */
import type { EnvironmentFiles } from '../../ports/environment-files'
import { createExclusive, kind, list, makeFolder, readData, readText, remove, update, writeText } from './entries'
import { readBytes, readTextAt } from './read'
import { checkReference, resolve, resolveEntry } from './resolve'
import { writeTextAt, writing } from './write'

export const environmentFiles: EnvironmentFiles = {
  readText,
  readData,
  writeText,
  update,
  createExclusive,
  makeFolder,
  remove,
  list,
  kind,
  checkReference,
  writing,
  resolve,
  resolveEntry,
  readBytes,
  readTextAt,
  writeTextAt
}
