/**
 * Prototypen anlegen, ändern und löschen, nur im Hauptprozess und nur in der
 * `.minimap/studio/` des Fensterordners (S2, S8). Anlegen mit
 * `createExclusive`: Die ID entsteht einmal je Absicht in der Oberfläche, ein
 * zweiter Aufruf mit derselben ID bekommt `exists` und legt keine zweite Datei
 * an. Ändern über `update` mit `expect: { version }` (SHA-256 des gelesenen
 * Inhalts); geändert wird der Text beim Schreiben, nicht der der Oberfläche,
 * fremde Schlüssel bleiben. Eine neuere Fassung wird weder geändert noch
 * gelöscht.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { StudioWriteReason } from '../../shared/studio/model'
import {
  patchPrototypeText,
  prototypeText,
  readPrototypeText,
  type PatchReason,
  type Prototype,
  type PrototypePatch
} from '../../shared/studio/prototype-file'
import type { EnvironmentFiles } from '../ports/environment-files'
import { PROTOTYPES_FOLDER, prototypeEntry } from './read'

type StudioWrite = { ok: true; version: string } | Refused<StudioWriteReason>

/** Legt einen Prototyp an; nie über eine vorhandene Datei. */
export async function createPrototype(
  files: Pick<EnvironmentFiles, 'makeFolder' | 'createExclusive'>,
  environment: AbsolutePath,
  prototype: Prototype
): Promise<StudioWrite> {
  const entry = prototypeEntry(prototype.id)
  const text = prototypeText(prototype)
  if (!entry || text === undefined) return { reason: 'invalid-fields' }
  const folder = await files.makeFolder(environment, PROTOTYPES_FOLDER, { parents: true })
  if (typeof folder === 'object') return folder
  const created = await files.createExclusive(environment, entry, text)
  return 'reason' in created ? created : { ok: true, version: created.version }
}

/** Ändert Name oder Quelle, nur wenn die Datei noch den Stand `version` hat. */
export async function changePrototype(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  id: string,
  version: string,
  patch: PrototypePatch
): Promise<StudioWrite> {
  const entry = prototypeEntry(id)
  if (!entry) return { reason: 'gone' }
  const why: { reason?: PatchReason } = {}
  const result = await files.update(
    environment,
    entry,
    (text) => {
      const patched = patchPrototypeText(text, patch)
      if ('reason' in patched) {
        why.reason = patched.reason
        return undefined
      }
      return patched.text
    },
    { expect: { version } }
  )
  if ('reason' in result) return result
  if (why.reason) return { reason: why.reason }
  return { ok: true, version: result.version }
}

/**
 * Löscht die Datei eines Prototyps, nur gegen den gelesenen Stand: Hat sie
 * einen anderen, `changed`, und sie bleibt. Eine neuere Fassung oder eine
 * kaputte Datei löscht das Studio nicht (der Explorer kann es).
 */
export async function removePrototype(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  id: string,
  version: string
): Promise<{ ok: true } | Refused<StudioWriteReason>> {
  const entry = prototypeEntry(id)
  if (!entry) return { reason: 'gone' }
  const read = await files.readText(environment, entry)
  if ('reason' in read) return read.reason === 'missing' ? { reason: 'gone' } : read
  if (read.version !== version) return { reason: 'changed' }
  const parsed = readPrototypeText(read.text)
  if ('reason' in parsed) return parsed
  if (parsed.kind === 'newer') return { reason: 'newer-version' }
  const removed = await files.remove(environment, entry, { expect: { version } })
  return removed === 'removed' ? { ok: true } : removed
}
