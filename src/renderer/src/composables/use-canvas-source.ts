/**
 * Was eine Ticket- oder Sessionkarte der Canvas zeigt (whiteboard-canvas/04): der Zustand ihrer Quelle
 * aus den Stores des Fensters und das Öffnen auf ausdrücklichen Klick. Alle Karten derselben Quelle
 * lesen denselben Stand; nichts hier schreibt ins Dokument, ändert den Ausschnitt oder startet eine Session.
 */
import { computed, type ComputedRef } from 'vue'
import type { CanvasNode } from '../../../shared/canvas/model'
import type { Session } from '../../../shared/session'
import type { Ticket } from '../../../shared/workflow/model'
import { sessionState, sourceStateWord, ticketState, type SourceState } from '../canvas/source-state'
import { useSessionsStore } from '../stores/sessions'
import { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { statusLabel } from '../workflow/ticket-words'
import { useCanvasContext } from './use-canvas-context'
import { useMessages } from './use-i18n'
import { useShowAlone } from './use-show-alone'

/** So viele Zeichen der ID nennt eine Session ohne Titel. */
const SHORT_ID = 8

interface SourceCard<T> {
  state: ComputedRef<SourceState<T>>
  /** Das Wort für eine Quelle, die die Karte nicht zeigen kann; sonst `undefined`. */
  stateWord: ComputedRef<string | undefined>
  /** Das Statuswort der Quelle selbst, sobald sie da ist. */
  statusWord: ComputedRef<string | undefined>
  title: ComputedRef<string>
  open(): void
}

/** Die Quelle, sobald sie gefunden (auch verschoben) ist. */
const valueOf = <T>(state: SourceState<T>): T | undefined =>
  state.kind === 'found' || state.kind === 'moved' ? state.value : undefined

/** Die Ticketkarte eines Dateiknotens; der Pfad im Knoten gilt ab dem Vault, das Ticket ab der Umgebung. */
export function useTicketSource(node: () => CanvasNode): SourceCard<Ticket> {
  const context = useCanvasContext()
  const backlog = useWorkflowStateStore()
  const navigation = useWorkflowNavigationStore()
  const t = useMessages()
  const file = computed(() => node().file ?? '')
  const path = computed(() => context.resolved(file.value))
  const state = computed(() => ticketState(path.value, backlog.snapshot, context.file(file.value)))
  const ticket = computed(() => valueOf(state.value))
  return {
    state,
    stateWord: computed(() => sourceStateWord(state.value, t.value.canvasSources.state)),
    statusWord: computed(() => (ticket.value ? statusLabel(ticket.value.status) : undefined)),
    title: computed(() => ticket.value?.title || file.value.slice(file.value.lastIndexOf('/') + 1)),
    open() {
      if (ticket.value) navigation.openTicket(ticket.value.path)
    }
  }
}

/** Die Sessionkarte eines Textknotens. Öffnen zeigt eine ruhende Session nur zum Lesen. */
export function useSessionSource(id: () => string): SourceCard<Session> {
  const sessions = useSessionsStore()
  const { openSession } = useShowAlone()
  const t = useMessages()
  const state = computed(() => sessionState(id(), sessions.sessions, sessions.availability))
  const session = computed(() => valueOf(state.value))
  return {
    state,
    stateWord: computed(() => sourceStateWord(state.value, t.value.canvasSources.state)),
    statusWord: computed(() => {
      const status = session.value?.status
      if (!session.value) return undefined
      return status ? t.value.status.session[status] : t.value.providerSettings.unknown
    }),
    title: computed(() => session.value?.title || t.value.canvasSources.untitledSession(id().slice(0, SHORT_ID))),
    open() {
      if (session.value) void openSession(session.value)
    }
  }
}
