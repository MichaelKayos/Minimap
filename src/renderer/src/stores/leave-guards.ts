import { defineStore } from 'pinia'
import { inScope, type PaneId, type PaneScope } from '../../../shared/pane'
import { useEditingStore } from './editing'

/**
 * Wer den Hauptbereich verlassen darf: Dateien mit Änderungen fragen, eine
 * Canvas fragt über ihren Wächter. Aus dem Terminals-Store gezogen (technik/136).
 * Beides hängt je Feld an seiner ID (app-rahmen/46).
 */
export const useLeaveGuardsStore = defineStore('leaveGuards', () => {
  const editing = useEditingStore()

  /**
   * Führt `run` aus, sobald die Dateien in den Feldern es zulassen: gleich, wenn
   * nichts ungespeichert ist, sonst nach der Rückfrage. Mit „Abbrechen“ geschieht
   * nichts. Nur Wege, die der Nutzer geht, fragen; was sich von selbst ergibt, nicht.
   */
  function leaving(panes: PaneScope, run: () => void): void {
    if (!editing.hasUnsaved(panes)) return run()
    void editing.confirmLeave(panes).then((allowed) => {
      if (allowed) run()
    })
  }

  /**
   * Ein Feld mit einer Canvas mit ungeschriebenen Änderungen fragt, bevor ihre Ansicht verschwindet. `true`:
   * weiter. Gesperrt sind nur die Wege des Nutzers, die den Hauptbereich wechseln (`guarded`).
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
  /**
   * Ohne Wächter läuft `fn` sofort. Das Versprechen erfüllt sich, wenn `fn` gelaufen ist oder der Wächter
   * abgelehnt hat: Wer danach den Fokus setzt, wartet darauf.
   */
  function guarded<A extends unknown[]>(
    fn: (...args: A) => void,
    panes: PaneScope = 'all'
  ): (...args: A) => Promise<void> {
    return (...args) => {
      if (!inScope(leaveGuards.keys(), panes).some((pane) => leaveGuards.has(pane))) {
        fn(...args)
        return Promise.resolve()
      }
      return mayLeave(panes).then((ok) => {
        if (ok) fn(...args)
      })
    }
  }
  function guardedAsync<A extends unknown[]>(fn: (...args: A) => Promise<void>): (...args: A) => Promise<void> {
    return async (...args) => {
      if (leaveGuards.size > 0 && !(await mayLeave('all'))) return
      await fn(...args)
    }
  }

  /**
   * Die Felder `panes` gehen, etwa bei Zurück und Vor (app-rahmen/44): erst jede
   * Canvas, dann jede Datei mit Änderungen, einzeln. `false`: „Abbrechen“.
   */
  async function confirm(panes: PaneScope): Promise<boolean> {
    return (await mayLeave(panes)) && (await editing.confirmLeave(panes))
  }

  return { leaving, confirm, registerLeaveGuard, unregisterLeaveGuard, hasGuardedUnsaved, guarded, guardedAsync }
})
