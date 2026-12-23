/** Die Variablen einer Sitzung im Ticket. Werte samt Formatierung, wie sie heute in die Vorlage gehen. */
import { columnOf, sessionPhase } from '../workflow/board'
import { taskFor } from '../workflow/session-tasks'
import { labelsOf } from './labels'
import type { TemplateVariable } from './types'

export const ticketVariables: readonly TemplateVariable[] = [
  {
    id: 'file',
    names: { de: 'datei', en: 'file' },
    description: 'file',
    context: 'ticket',
    uses: [{ use: 'ticket-session', required: true }, { use: 'free-session' }],
    // Im Ticket sein Pfad, in der freien Session die Erwähnung `@pfad`, wie sie das Ziehen aufs Terminal ergibt.
    resolve: ({ ticket, file }) => ticket?.path ?? file
  },
  {
    id: 'ticket',
    names: { de: 'ticket', en: 'ticket' },
    description: 'ticket',
    context: 'ticket',
    uses: [{ use: 'ticket-session' }, { use: 'feature-session' }],
    // Im neuen Feature das Ticket „Erstes Konzept“, sonst dessen Spezifikation.
    resolve: ({ ticket, newFeature }) =>
      ticket?.path ?? (newFeature && (newFeature.ticket ?? `${newFeature.path}/spec.md`))
  },
  {
    id: 'references',
    names: { de: 'referenzen', en: 'references' },
    description: 'references',
    context: 'ticket',
    uses: [{ use: 'ticket-session' }],
    resolve: ({ ticket, language }) =>
      ticket &&
      (ticket.references.length
        ? `${labelsOf(language).references}\n${ticket.references.map((path) => `- ${path}`).join('\n')}\n\n`
        : '')
  },
  {
    id: 'task',
    names: { de: 'auftrag', en: 'task' },
    description: 'task',
    context: 'ticket',
    uses: [{ use: 'ticket-session', required: true }],
    // Erst die Phase aus Status und Spalte, dann der Typ (`sessionPhase`).
    resolve: ({ ticket, config, language }) =>
      ticket && config && taskFor(ticket, sessionPhase(ticket, config), config, language ?? 'de')
  },
  {
    id: 'ticket-title',
    names: { de: 'ticket-titel', en: 'ticket-title' },
    description: 'ticketTitle',
    context: 'ticket',
    uses: [{ use: 'ticket-session' }],
    resolve: ({ ticket }) => ticket?.title
  },
  {
    id: 'ticket-status',
    names: { de: 'ticket-status', en: 'ticket-status' },
    description: 'ticketStatus',
    context: 'ticket',
    uses: [{ use: 'ticket-session' }],
    // Das Statuswort, wie es das Board liest (erstes Wort, klein).
    resolve: ({ ticket }) => ticket?.status
  },
  {
    id: 'ticket-type',
    names: { de: 'ticket-typ', en: 'ticket-type' },
    description: 'ticketType',
    context: 'ticket',
    uses: [{ use: 'ticket-session' }],
    resolve: ({ ticket }) => ticket?.type
  },
  {
    id: 'column',
    names: { de: 'spalte', en: 'column' },
    description: 'column',
    context: 'ticket',
    uses: [{ use: 'ticket-session' }],
    // Der Titel der Spalte, in der die Karte steht (`columnOf`).
    resolve: ({ ticket, config }) => {
      if (!ticket || !config) return undefined
      const id = columnOf(ticket, config)
      return config.columns.find((column) => column.id === id)?.title ?? id
    }
  }
]
