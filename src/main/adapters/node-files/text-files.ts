/**
 * Adapter zum Port „Dateien der Umgebung“ (`ports/environment-files.ts`) mit
 * `node:fs`. Einträge der Umgebung in `entries.ts`, Auflösen in `resolve.ts`,
 * Lesen in `read.ts`, Schreiben in `write.ts`, `update` in `update.ts`; `environmentFiles` fasst alles
 * zusammen.
 */
import type { AbsolutePath, EntryPath } from '../../../shared/brands'
import type { EnvironmentFiles, UpdateChange, UpdateOptions } from '../../ports/environment-files'
import {
  createExclusive,
  kind,
  list,
  makeFolder,
  probeMove,
  readBytes,
  readLines,
  readText,
  remove,
  removeEmptyFolder,
  stat,
  writeText
} from './entries'
import { childNames } from './child-names'
import { folderAt, readTextAt } from './read'
import { sha1OfBytes, sha256OfText } from '../node-hash'
import { checkReference, resolve } from './resolve'
import { updateText } from './update'
import { locked, writing } from './write'

/**
 * Aufrufe von `update` auf denselben Eintrag laufen nacheinander. Der Schlüssel
 * ist Umgebung und Eintrag, wie genannt; schreibt jemand dieselbe Datei unter
 * einem anderen Namen (über einen Verweis), schützt die `version`. Eigene
 * Schlüssel neben denen von `writeText`, das darin unter seiner Sperre schreibt.
 */
const updateKey = (environment: string, entry: string): string => `\0update\0${environment}\0${entry}`

export const environmentFiles: EnvironmentFiles = {
  readText,
  readLines,
  readBytes,
  writeText,
  // Über das Objekt selbst: So gilt, was `readText` und `writeText` hier tun, auch für `update`.
  update(environment: AbsolutePath, entry: EntryPath, change: UpdateChange<string>, options?: UpdateOptions) {
    return locked(updateKey(environment, entry), () =>
      updateText(environmentFiles, environment, entry, change, options)
    )
  },
  createExclusive,
  makeFolder,
  childNames,
  remove,
  removeEmptyFolder,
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
