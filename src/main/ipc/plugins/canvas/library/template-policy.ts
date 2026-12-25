/**
 * Was eine neue Vorlage an Dateibezügen behält (whiteboard-vorlagen/01, Entscheidung 8): Ein
 * Dateiknoten bleibt, wenn sein Pfad teilbar ist (relativ, nicht privat), die Datei in der Umgebung
 * des Fensters liegt und die Vorlage sie von ihrem Ort aus mit einem relativen Pfad erreicht. Im
 * Projekt gelten Pfade ab dem Vault des Boards (`vaultRootOf`), der Pfad wird auf den Vault der
 * Vorlage umgerechnet; persönlich ab der Umgebung. Ohne Umgebung erreicht die Vorlage keine Datei.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../../../../shared/brands'
import type { CanvasDoc } from '../../../../../shared/canvas/model'
import type { WhiteboardScope } from '../../../../../shared/contract/whiteboard-library'
import {
  fileReferences,
  isSharablePath,
  isWebLink,
  type ReferencePolicy
} from '../../../../../shared/whiteboards/references'
import { vaultRootOf } from '../file'
import type { EnvironmentFiles } from '../../../../ports/environment-files'

interface PolicyInput {
  scope: WhiteboardScope
  /** Die Umgebung des Fensters; ohne keine Dateibezüge. */
  environment: AbsolutePath | undefined
  /** Board und Vorlage, relativ zur Wurzel des Bereichs. */
  source: EntryPath
  target: EntryPath
}

const partsOf = (path: string): string[] => path.split(/[\\/]/).filter((part) => part && part !== '.')

/** Der Pfad relativ zum Vault, oder `undefined`, wenn er außerhalb liegt. */
function relativeTo(vault: EntryPath, entry: EntryPath): string | undefined {
  if (vault === ROOT_ENTRY) return entry
  return entry.startsWith(`${vault}/`) ? entry.slice(vault.length + 1) : undefined
}

/** Die Politik für die Dateiknoten von `doc`; geprüft wird jede Datei einmal, vor dem Umbau. */
export async function templatePolicy(
  files: EnvironmentFiles,
  doc: CanvasDoc,
  { scope, environment, source, target }: PolicyInput
): Promise<ReferencePolicy> {
  const kept = new Map<string, string>()
  if (environment !== undefined) {
    const project = scope === 'project'
    const [from, to] = project
      ? await Promise.all([vaultRootOf(files, environment, source), vaultRootOf(files, environment, target)])
      : [ROOT_ENTRY, ROOT_ENTRY]
    await Promise.all(
      fileReferences(doc).map(async (path) => {
        if (!isSharablePath(path)) return
        const entry = childEntry(from, ...partsOf(path))
        if (entry === undefined || !isSharablePath(entry)) return
        if ((await files.checkReference(environment, entry)) === undefined) return
        const kind = await files.kind(environment, entry)
        if (kind !== 'file' && kind !== 'folder') return
        const rebased = relativeTo(to, entry)
        if (rebased !== undefined) kept.set(path, rebased)
      })
    )
  }
  return { file: (path) => kept.get(path), link: isWebLink }
}
