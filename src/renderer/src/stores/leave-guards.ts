import { defineStore } from 'pinia'
import { inScope, type PaneId, type PaneScope } from '../../../shared/pane'
import { useEditingStore } from './editing'

/**
 * Wer den Hauptbereich verlassen darf: Dateien mit Änderungen fragen, eine
 * Canvas fragt über ihren Wächter. Aus dem Terminals-Store gezogen (technik/136);
 * gefragt werden sie nur von `navigate` (`stores/view.ts`, technik/178).
 * Beides hängt je Feld an seiner ID (app-rahmen/46).
 */
export const useLeaveGuardsStore = defineStore('leaveGuards', () => {
  const editing = useEditingStore()

  /**
   * Ein Feld mit einer Canvas mit ungeschriebenen Änderungen fragt, bevor ihre Ansicht verschwindet. `true`:
   * weiter. Gefragt wird, wenn ein Weg das Feld schließt (`navigate` in `stores/view.ts`).
   */
  const leaveGuards = new Map<PaneId, () => Promise<boolean>>()
  /** Ob die Ansicht mit Wächter gerade Ungespeichertes hat, ohne zu fragen; etwa für die Rückfrage beim Löschen. */
  const unsavedChecks = new Map<PaneId, () => boolean>()
  function registerLeaveGuard(pane: PaneId, guard: () => Promise<boolean>, unsaved?: () => boolean): void {
    leaveGuards.set(pane, guard)
    if (unsaved) unsavedChecks.set(pane, unsaved)
    else unsavedChecks.delete(pane)
  }
  function unregisterLeaveGuard(pane: PaneId, guard: () => Promise<boolean>): void {
    if (leaveGuards.get(pane) !== guard) return
    leaveGuards.delete(pane)
    unsavedChecks.delete(pane)
  }
  /** Eine Ansicht mit Wächter, etwa eine Canvas, hat in diesem Feld Ungespeichertes. */
  function hasGuardedUnsaved(pane: PaneId): boolean {
    return unsavedChecks.get(pane)?.() ?? false
  }
  async function mayLeave(panes: PaneScope): Promise<boolean> {
    for (const pane of inScope(leaveGuards.keys(), panes))
      if (!((await leaveGuards.get(pane)?.()) ?? true)) return false
    return true
  }
  // Auch Fenster schließen und App beenden fragen die Canvas, nicht nur die Wege im Hauptbereich.
  editing.addLeaveCheck(() => mayLeave('all'))
  /** Ob in einem der Felder Ungespeichertes steht: eine Datei mit Änderungen oder eine Canvas. Dann fragt `confirm`. */
  function hasUnsaved(panes: readonly PaneId[]): boolean {
    if (!panes.length) return false
    // Eine Ansicht mit Wächter, die nicht sagt, ob sie Ungespeichertes hat, wird gefragt.
    return (
      editing.hasUnsaved(panes) || panes.some((pane) => leaveGuards.has(pane) && (unsavedChecks.get(pane)?.() ?? true))
    )
  }

  /**
   * Die Felder `panes` gehen, etwa bei Zurück und Vor (app-rahmen/44): erst jede
   * Canvas, dann jede Datei mit Änderungen, einzeln. `false`: „Abbrechen“.
   */
  async function confirm(panes: PaneScope): Promise<boolean> {
    return (await mayLeave(panes)) && (await editing.confirmLeave(panes))
  }

  return { hasUnsaved, confirm, registerLeaveGuard, unregisterLeaveGuard, hasGuardedUnsaved }
})
