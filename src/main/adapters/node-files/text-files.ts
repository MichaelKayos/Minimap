/**
 * Adapter zum Port „Dateien der Umgebung“ (`ports/environment-files.ts`) mit
 * `node:fs`. Einträge der Umgebung in `entries.ts`, Auflösen in `resolve.ts`,
 * Lesen in `read.ts`, Schreiben in `write.ts`; `environmentFiles` fasst alles
 * zusammen.
 */
import type { EnvironmentFiles } from '../../ports/environment-files'
import {
  createExclusive,
  kind,
  list,
  makeFolder,
  probeMove,
  readBytes,
  readText,
  remove,
  stat,
  update,
  writeText
} from './entries'
import { folderAt, readTextAt } from './read'
import { sha1OfBytes, sha256OfText } from '../node-hash'
import { checkReference, resolve } from './resolve'
import { writing } from './write'

export const environmentFiles: EnvironmentFiles = {
  readText,
  readBytes,
  writeText,
  update,
  createExclusive,
  makeFolder,
  remove,
  probeMove,
  list,
  kind,
  stat,
  checkReference,
  writing,
  resolve,
  readTextAt,
  folderAt,
  hash: { sha1OfBytes, sha256OfText }
}
