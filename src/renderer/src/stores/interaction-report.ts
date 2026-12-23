import { defineStore } from 'pinia'
import { api } from '../app/api'

type TicketInput = Parameters<typeof api.interactionReport.ticket>[0]

/**
 * Der Folgeauftrag aus einem Bericht (agent-driven-interactions/31): der eine schreibende Schritt, nach Bestätigung der
 * Vorschau. Vergleich und Vorschau liest der Baustein selbst (`reads: true`).
 */
export const useInteractionReportStore = defineStore('interaction-report', () => {
  const ticket = (input: TicketInput) => api.interactionReport.ticket(input)
  return { ticket }
})
