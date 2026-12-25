/**
 * Schreibt den Index eines Speicherbereichs (whiteboards/06 und 04): ein Weg für jede
 * Änderung an Metadaten (Archiv, Gruppen, Zuordnungen). Die Änderung läuft gegen den Stand
 * der Datei in einem Zug mit dem Schreiben und nie im anderen Bereich.
 *
 * Der Index bleibt, wie er ist (`read-only`), wenn eine neuere App ihn geschrieben hat oder
 * er unlesbar ist (etwa mit Konfliktmarken aus Git); eine abgewiesene Änderung (`refused`)
 * schreibt ebenfalls nichts.
 */
import type { AbsolutePath } from '../../../../../shared/brands'
import type { WhiteboardGroupReason } from '../../../../../shared/contract/whiteboard-library'
import { fileProblem, type FileProblem } from '../../../../../shared/file-problem'
import type { EnvironmentFiles } from '../../../../ports/environment-files'
import type { WhiteboardProfile } from '../../../../ports/whiteboard-profile'
import { indexText, isIndexText, isNewerIndex, parseIndexText, PROJECT_FOLDER, PROJECT_INDEX } from './index-file'
import type { IndexChange } from './index-groups'

/** Ergebnis eines Schreibens: erledigt, ein Dateifehler oder abgewiesen. */
export type IndexWrite = { ok: true } | FileProblem | { refused: WhiteboardGroupReason }

/** Ein Bereich: das Projekt einer Umgebung oder das Profil. */
type IndexPlace = { scope: 'project'; environment: AbsolutePath } | { scope: 'personal' }

export function createIndexStore({ files, stored }: { files: EnvironmentFiles; stored: WhiteboardProfile }) {
  /**
   * Ändert den Index des Bereichs mit `change`. `entry` nennt den Eintrag eines Fehlers im
   * Profil; im Projekt ist es immer der Index.
   */
  async function change(
    place: IndexPlace,
    next: (raw: Record<string, unknown>) => IndexChange,
    entry: string
  ): Promise<IndexWrite> {
    let kept = false
    let refusal: { refused: WhiteboardGroupReason } | undefined
    const apply = (raw: Record<string, unknown>): Record<string, unknown> | undefined => {
      kept = isNewerIndex(raw)
      if (kept) return undefined
      const changed = next(raw)
      if ('refused' in changed) refusal = changed
      return 'index' in changed ? changed.index : undefined
    }
    if (place.scope === 'personal') {
      // Eine Datei einer neueren App lässt der Adapter stehen, ohne `apply` zu rufen.
      const written = stored.index.change(apply)
      if ('reason' in written) return fileProblem(written.reason, entry)
      if (refusal) return refusal
      return kept ? fileProblem('read-only', entry) : { ok: true }
    }
    const folder = await files.makeFolder(place.environment, PROJECT_FOLDER, { parents: true })
    if (typeof folder === 'object') return fileProblem(folder.reason, PROJECT_INDEX)
    const written = await files.update(
      place.environment,
      PROJECT_INDEX,
      (text) => {
        if (text !== undefined && !isIndexText(text)) {
          kept = true
          return undefined
        }
        const changed = apply(parseIndexText(text))
        return changed === undefined ? undefined : indexText(changed)
      },
      { create: true }
    )
    if (refusal) return refusal
    if (kept) return fileProblem('read-only', PROJECT_INDEX)
    return 'reason' in written ? fileProblem(written.reason, PROJECT_INDEX) : { ok: true }
  }

  return { change }
}
