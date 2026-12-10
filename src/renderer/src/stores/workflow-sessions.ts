/**
 * Das Workflow-Board, Tickets und ihre Sessions: welche Session an einem
 * Ticket läuft oder dich braucht, die Zähler je Feature und Board, was eine
 * Karte als Nächstes anbietet und was eine Session täte.
 */
import { defineStore } from 'pinia'
import { computed } from 'vue'
import type { Session } from '../../../shared/session'
import {
  attentionCounts,
  liveSession,
  needsYouFirst,
  nextStart as nextStartOf,
  sessionLookup,
  sessionPhase,
  ticketSessionState,
  type AttentionCounts,
  type NextStart,
  type SessionPhase,
  type TicketSessionState
} from '../../../shared/workflow/board'
import type { Ticket } from '../../../shared/workflow/model'
import { useSessionsStore } from './sessions'
import { useWorkflowStateStore } from './workflow-state'

export const useWorkflowSessionsStore = defineStore('workflow-sessions', () => {
  const state = useWorkflowStateStore()
  const sessionsStore = useSessionsStore()

  /** Sessions nach ID, auch nach früheren IDs. */
  const findSession = computed(() => sessionLookup(sessionsStore.sessions ?? []))

  /** Der dringendste Status der verknüpften Sessions eines Tickets, `none` ohne bekannte. */
  const sessionState = (ticket: Ticket): TicketSessionState => ticketSessionState(ticket, findSession.value)
  /**
   * Die laufende Session eines Tickets (`liveSession`): verknüpft, nicht
   * archiviert, ihr Prozess lebt noch. Nur dann fragt der Start-Knopf nach.
   */
  const runningSessionOf = (ticket: Ticket): Session | undefined => liveSession(ticket, findSession.value)
  /** Offene Tickets zählen; geschlossene, archivierte und verworfene brauchen niemanden mehr. */
  const counts = (list: readonly Ticket[]): AttentionCounts => attentionCounts(list, sessionState)
  /** Je Feature: Tickets, deren Session dich braucht, und solche, deren Session läuft. */
  const featureAttention = computed(() => {
    const byFeature = new Map<string, Ticket[]>()
    for (const one of state.tickets) byFeature.set(one.feature, [...(byFeature.get(one.feature) ?? []), one])
    return new Map([...byFeature].map(([id, list]) => [id, counts(list)]))
  })
  const attentionOf = (id: string): AttentionCounts => featureAttention.value.get(id) ?? { needsYou: 0, running: 0 }
  /** Das Board des offenen Features: „braucht dich“ und „läuft“ getrennt. */
  const boardAttention = computed(() => counts(state.featureTickets))
  /** Für den Knopf „Features“ im Raster: Tickets aller Features, deren Session dich braucht. */
  const needsYouTotal = computed(() => [...featureAttention.value.values()].reduce((sum, one) => sum + one.needsYou, 0))
  /** In einer Spalte: Karten, die dich brauchen, zuerst; sonst bleibt die Folge. */
  const sortForColumn = <T extends Ticket>(list: readonly T[]): T[] => needsYouFirst(list, sessionState)

  /** Was die Karte als Nächstes anbietet: Phase des nächsten Starts, ob er geht, und die Session zum Öffnen. */
  function nextStart(ticket: Ticket): NextStart | undefined {
    const settings = state.config
    if (!settings) return undefined
    return nextStartOf(ticket, state.tickets, settings, findSession.value, state.isSunset(ticket.feature))
  }
  /** Was eine Session mit dem Ticket täte. */
  const phaseOf = (ticket: Ticket): SessionPhase => sessionPhase(ticket, state.config)

  return {
    findSession,
    sessionState,
    runningSessionOf,
    featureAttention,
    attentionOf,
    boardAttention,
    needsYouTotal,
    sortForColumn,
    nextStart,
    phaseOf
  }
})
