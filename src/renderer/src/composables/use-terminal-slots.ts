import { shallowReactive, watch } from 'vue'
import type { Session } from '../../../shared/session'

/** Woran die Terminals sich abgleichen; die Ansicht reicht Stores herein. */
interface TerminalSync {
  /** Die Sessions der Umgebung, `undefined`, solange die Liste fehlt. */
  sessions: () => Session[] | undefined
  /** Die Terminals in den Feldern (`useViewStore().terminalIds`). */
  terminalIds: () => readonly string[]
  /** Gleicht die Terminals mit den Sessions ab (`useTerminalsStore().syncWithSessions`). */
  sync: (sessions: Session[]) => void
}

/**
 * Die Stellen, an denen die Terminals der Umgebung hängen (`EnvironmentTerminals.vue`):
 * auf den Kacheln von Sessions und Shells und in den Feldern der Anordnung. Aus
 * `EnvironmentView.vue` gelöst (app-rahmen/65). Ändern sich Sessions oder Felder, gleichen
 * die Terminals sich ab (infrastructure/27).
 */
export function useTerminalSlots(terminals: TerminalSync) {
  // Auch beim Verlassen des Vollbilds: Ein gescheitertes Terminal ist dann weg,
  // und die App versucht es einmal neu. Erst nach dem Zeichnen, sonst behielte
  // Vue das alte Terminal ohne Prozess.
  watch(
    [terminals.sessions, terminals.terminalIds],
    ([sessions]) => {
      if (sessions) terminals.sync(sessions)
    },
    { immediate: true, flush: 'post' }
  )

  /** Nach der ID der Session die Stelle auf ihrer Kachel für das Terminal (`SessionTile.vue`). */
  const tileSlots = shallowReactive(new Map<string, HTMLElement>())
  /** Nach der ID des Feldes die Stelle für sein Terminal (`LayoutPane.vue`). */
  const paneStages = shallowReactive(new Map<string, HTMLElement>())
  /** Nach der Nummer der Shell die Stelle auf ihrer Kachel (`ShellTile.vue`, terminal/42). */
  const shellSlots = shallowReactive(new Map<string, HTMLElement>())

  function setSlot(slots: Map<string, HTMLElement>, key: string, slot: HTMLElement | undefined): void {
    if (slot) slots.set(key, slot)
    else slots.delete(key)
  }

  return { tileSlots, paneStages, shellSlots, setSlot }
}
