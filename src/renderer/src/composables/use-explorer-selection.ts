import { computed, ref, watch, type ComputedRef } from 'vue'
import { isMoveKey } from '../explorer/explorer-navigation'
import { anchorWhenExtending, inTreeOrder, stillShown } from '../explorer/explorer-view'
import { rangeOf } from '../../../shared/explorer-delete'

/**
 * Die Mehrfachauswahl im Datei-Baum (dateien/24) mit ihrem Anker. `entryPaths`:
 * die Pfade aller Einträge in der Reihenfolge des Baums.
 */
export function useExplorerSelection(entryPaths: ComputedRef<string[]>) {
  /**
   * Die Auswahl in der Reihenfolge, in der sie entstand. Leer heißt: wie
   * bisher, nur die Datei in der Vorschau ist hervorgehoben.
   */
  const selection = ref<string[]>([])
  /** Von hier aus wählen Umschalt-Klick und Umschalt+Pfeil einen Bereich. */
  const anchorPath = ref<string>()
  const selected = computed(() => new Set(selection.value))
  /** Die Auswahl in der Reihenfolge des Baums. */
  const orderedSelection = (): string[] => inTreeOrder(entryPaths.value, selected.value)

  // Was im Baum nicht mehr zu sehen ist, etwa unter einem zugeklappten Ordner, löscht Entf nicht.
  watch(entryPaths, (paths) => {
    if (!selection.value.length) return
    const remaining = stillShown(selection.value, new Set(paths))
    if (remaining !== selection.value) selection.value = [...remaining]
  })

  /**
   * Vor einer Bewegung: Mit Umschalt beginnt der Bereich an der Zeile `path` (oder bleibt am Anker einer
   * Auswahl), ohne Umschalt ist die Auswahl weg. Gibt zurück, ob die Bewegung die Auswahl erweitert.
   */
  function beforeMove(event: KeyboardEvent, path: string): boolean {
    if (!isMoveKey(event.key)) return false
    if (event.shiftKey) {
      anchorPath.value = anchorWhenExtending(selection.value, anchorPath.value, path)
      return true
    }
    selection.value = []
    anchorPath.value = undefined
    return false
  }

  /** Wählt vom Anker bis zum Cursor. */
  function selectTo(cursorPath: string | undefined): void {
    if (anchorPath.value === undefined || cursorPath === undefined) return
    selection.value = rangeOf(entryPaths.value, anchorPath.value, cursorPath)
  }

  return { selection, anchorPath, selected, orderedSelection, beforeMove, selectTo }
}
