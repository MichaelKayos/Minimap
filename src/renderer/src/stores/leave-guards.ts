import { defineStore } from 'pinia'
import type { Half } from '../sessions/split-view'
import { useEditingStore } from './editing'

/** Beide Hälften des Hauptbereichs. */
export const allHalves: Half[] = ['primary', 'secondary']

/**
 * Wer den Hauptbereich verlassen darf: Dateien mit Änderungen fragen, eine
 * Canvas fragt über ihren Wächter. Aus dem Terminals-Store gezogen (technik/136).
 */
export const useLeaveGuardsStore = defineStore('leaveGuards', () => {
  const editing = useEditingStore()

  /**
   * Führt `run` aus, sobald die Dateien in den Hälften es zulassen: gleich, wenn
   * nichts ungespeichert ist, sonst nach der Rückfrage. Mit „Abbrechen“ geschieht
   * nichts. Nur Wege, die der Nutzer geht, fragen; was sich von selbst ergibt, nicht.
   */
  function leaving(halves: Half[], run: () => void): void {
    if (!editing.hasUnsaved(halves)) return run()
    void editing.confirmLeave(halves).then((allowed) => {
      if (allowed) run()
    })
  }

  /**
   * Eine Canvas-Hälfte mit ungeschriebenen Änderungen fragt, bevor ihre Ansicht verschwindet. `true`:
   * weiter. Gesperrt sind nur die Wege des Nutzers, die den Hauptbereich wechseln (`guarded`).
   */
  const leaveGuards = new Map<Half, () => Promise<boolean>>()
  /** Ob die Ansicht mit Wächter gerade Ungespeichertes hat, ohne zu fragen; etwa für die Rückfrage beim Löschen. */
  const unsavedChecks = new Map<Half, () => boolean>()
  function registerLeaveGuard(half: Half, guard: () => Promise<boolean>, unsaved?: () => boolean): void {
    leaveGuards.set(half, guard)
    if (unsaved) unsavedChecks.set(half, unsaved)
    else unsavedChecks.delete(half)
  }
  function unregisterLeaveGuard(half: Half, guard: () => Promise<boolean>): void {
    if (leaveGuards.get(half) !== guard) return
    leaveGuards.delete(half)
    unsavedChecks.delete(half)
  }
  /** Eine Ansicht mit Wächter, etwa eine Canvas, hat in dieser Hälfte Ungespeichertes. */
  function hasGuardedUnsaved(half: Half): boolean {
    return unsavedChecks.get(half)?.() ?? false
  }
  async function mayLeave(halves: Half[]): Promise<boolean> {
    for (const half of halves) if (!((await leaveGuards.get(half)?.()) ?? true)) return false
    return true
  }
  // Auch Fenster schließen und App beenden fragen die Canvas, nicht nur die Wege im Hauptbereich.
  editing.addLeaveCheck(() => mayLeave(allHalves))
  /**
   * Ohne Wächter läuft `fn` sofort. Das Versprechen erfüllt sich, wenn `fn` gelaufen ist oder der Wächter
   * abgelehnt hat: Wer danach den Fokus setzt, wartet darauf.
   */
  function guarded<A extends unknown[]>(
    fn: (...args: A) => void,
    halves: Half[] = allHalves
  ): (...args: A) => Promise<void> {
    return (...args) => {
      if (!halves.some((half) => leaveGuards.has(half))) {
        fn(...args)
        return Promise.resolve()
      }
      return mayLeave(halves).then((ok) => {
        if (ok) fn(...args)
      })
    }
  }
  function guardedAsync<A extends unknown[]>(fn: (...args: A) => Promise<void>): (...args: A) => Promise<void> {
    return async (...args) => {
      if (leaveGuards.size > 0 && !(await mayLeave(allHalves))) return
      await fn(...args)
    }
  }

  return { leaving, registerLeaveGuard, unregisterLeaveGuard, hasGuardedUnsaved, guarded, guardedAsync }
})
