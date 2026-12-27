import { watch, type Ref } from 'vue'
import { nextFocus } from '../../../shared/explorer-delete'
import { explorerKeys, type ExplorerKeyServices } from '../explorer/explorer-keys'
import type { ExplorerRow } from '../stores/explorer'

/** Eine Zeile mit Eintrag, also kein Hinweis wie „leer“. */
export type EntryRow = Exclude<ExplorerRow, { kind: 'note' }>

type KeysViewport = Parameters<typeof explorerKeys>[0] & { cursorPath: Ref<string | undefined> }
type KeysSelection = Parameters<typeof explorerKeys>[1] & { anchorPath: Ref<string | undefined> }

/** Was die Tasten auslösen und was nach dem Löschen gilt; der Baum reicht Stores und DOM herein. */
interface ExplorerKeyEffects extends ExplorerKeyServices<ExplorerRow> {
  entryPaths: () => string[]
  /** Der Lauf von „Löschen …“ (`useDeletingStore().current`). */
  deleting: () => { deleted?: string[] } | undefined
  /** Gibt dem Baum den Fokus zurück, wenn ihn sonst niemand hat. */
  refocus: () => void
}

/**
 * Die Tastatur im Datei-Baum (infrastructure/24): die Tasten selbst als Fabrik `explorerKeys` in
 * `explorer/explorer-keys.ts` (infrastructure/27). Hier bleibt, was nach dem Löschen gilt: Die Auswahl
 * ist leer und der Cursor auf dem nächsten Eintrag, der bleibt.
 */
export function useExplorerKeys(viewport: KeysViewport, choice: KeysSelection, services: ExplorerKeyEffects) {
  let rowsBeforeDelete: string[] = []
  watch(services.deleting, (run) => {
    if (!run) return
    if (run.deleted === undefined) {
      rowsBeforeDelete = services.entryPaths()
      return
    }
    if (!run.deleted.length) return
    const next = nextFocus(rowsBeforeDelete, run.deleted)
    choice.selection.value = []
    choice.anchorPath.value = next
    if (next !== undefined) viewport.cursorPath.value = next
    services.refocus()
  })

  return explorerKeys(viewport, choice, services)
}
