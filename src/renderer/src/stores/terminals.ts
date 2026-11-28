import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { Session } from '../../../shared/session'

/** Vorerst nur, was im Hintergrund läuft oder schon in der App offen ist. */
export function canOpen(session: Session): boolean {
  return session.location === 'background' || session.location === 'app'
}

/** Die Terminals dieses Fensters und welches davon im Vollbild ist. */
export const useTerminalsStore = defineStore('terminals', () => {
  /** Sessions mit einem Terminal in diesem Fenster. */
  const openIds = shallowRef<string[]>([])
  /** Die Session im Vollbild. `undefined` heißt: Das Raster ist zu sehen. */
  const activeId = ref<string>()
  /** Terminals ohne Prozess. Sie bleiben, bis ihre Meldung einmal zu sehen war. */
  const failed = new Set<string>()
  let following = false

  function remove(sessionId: string): void {
    failed.delete(sessionId)
    openIds.value = openIds.value.filter((id) => id !== sessionId)
    if (activeId.value === sessionId) activeId.value = undefined
  }

  /** Wechselt ins Vollbild einer Session oder mit `undefined` ins Raster. */
  function activate(sessionId: string | undefined): void {
    const left = activeId.value
    activeId.value = sessionId
    if (left && left !== sessionId && failed.has(left)) remove(left)
  }

  function show(sessionId: string): void {
    if (!openIds.value.includes(sessionId)) openIds.value = [...openIds.value, sessionId]
    activate(sessionId)
  }

  /** Jede Session ist in der App höchstens einmal offen. */
  async function open(sessionId: string): Promise<void> {
    const here = openIds.value.includes(sessionId)
    if (!here && (await window.minimap.showTerminalElsewhere(sessionId))) return
    show(sessionId)
  }

  function back(): void {
    activate(undefined)
  }

  function fail(sessionId: string): void {
    failed.add(sessionId)
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  function follow(): void {
    if (following) return
    following = true
    window.minimap.onShowTerminal(show)
    window.minimap.onTerminalExit(({ sessionId, exitCode }) => {
      // Ohne Fehler: getrennt mit Ctrl+Z oder die Session ist beendet.
      if (exitCode === 0) remove(sessionId)
      else fail(sessionId)
    })
  }

  return { openIds, activeId, open, back, fail, follow }
})
