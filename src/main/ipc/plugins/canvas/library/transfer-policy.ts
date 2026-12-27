/**
 * Was ein Board beim Kopieren oder Verschieben zwischen den Speicherbereichen an Dateibezügen
 * behält (whiteboards/07, Spec Entscheidung 16). Dieselbe Regel wie für Vorlagen
 * (`template-policy.ts`), nur mit zwei Orten: Quelle und Ziel liegen in verschiedenen Bereichen.
 *
 * Dateiknoten zeigen immer in die Umgebung des Fensters: auf einem Projektboard ab dem Vault des
 * Boards (`vaultRootOf`), auf einem persönlichen ab der Umgebung selbst. Ein Bezug bleibt, wenn sein
 * Pfad teilbar ist (relativ, nicht privat), die Datei in der Umgebung liegt und das Ziel sie von
 * seinem Ort aus mit einem relativen Pfad erreicht; der Pfad wird auf das Ziel umgerechnet. Ohne
 * Umgebung, auch wenn die Bezüge aus einem anderen Projekt stammen (`library-transfer.ts`), erreicht das Ziel keine Datei. Kopiert wird nie eine Datei, nur der Bezug.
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

/** Ein Ende der Übertragung: Bereich und Pfad des Boards relativ zur Wurzel des Bereichs. */
interface BoardSpot {
  scope: WhiteboardScope
  path: EntryPath
}

/** Ab wo die Dateiknoten eines Boards gelten, relativ zur Umgebung. */
const baseOf = (files: EnvironmentFiles, environment: AbsolutePath, spot: BoardSpot): Promise<EntryPath> =>
  spot.scope === 'project' ? vaultRootOf(files, environment, spot.path) : Promise.resolve(ROOT_ENTRY)

/** Der Eintrag `entry` von `base` aus gesehen, oder `undefined`, wenn er nicht darunter liegt. */
function seenFrom(base: EntryPath, entry: EntryPath): string | undefined {
  if (base === ROOT_ENTRY) return entry
  return entry.startsWith(`${base}/`) ? entry.slice(base.length + 1) : undefined
}

/** Ob `entry` eine Datei oder ein Ordner in der Umgebung ist, ohne über einen Verweis hinauszuführen. */
async function reachable(files: EnvironmentFiles, environment: AbsolutePath, entry: EntryPath): Promise<boolean> {
  if (!isSharablePath(entry) || (await files.checkReference(environment, entry)) === undefined) return false
  const kind = await files.kind(environment, entry)
  return kind === 'file' || kind === 'folder'
}

/** Die Politik für die Dateiknoten von `doc` auf dem Weg von `source` nach `target`; jede Datei wird einmal geprüft. */
export async function transferPolicy(
  files: EnvironmentFiles,
  doc: CanvasDoc,
  environment: AbsolutePath | undefined,
  { source, target }: { source: BoardSpot; target: BoardSpot }
): Promise<ReferencePolicy> {
  const kept = new Map<string, string>()
  if (environment !== undefined) {
    const [from, to] = await Promise.all([baseOf(files, environment, source), baseOf(files, environment, target)])
    await Promise.all(
      fileReferences(doc).map(async (path) => {
        if (!isSharablePath(path)) return
        const entry = childEntry(from, ...path.split(/[\\/]/).filter((part) => part && part !== '.'))
        if (entry === undefined || !(await reachable(files, environment, entry))) return
        const rebased = seenFrom(to, entry)
        if (rebased !== undefined) kept.set(path, rebased)
      })
    )
  }
  return { file: (path) => kept.get(path), link: isWebLink }
}
