/**
 * Ein Board für die Komponententests des Workflows: Store mit Konfiguration,
 * Feature Alpha und drei Tickets wie in der E2E-Umgebung („Nordlicht“), ohne
 * `follow()` (das braucht Antworten der API, die die Fake-API nicht gibt).
 */
import { defaultConfig } from '@src/shared/workflow/config'
import type { Feature, Ticket } from '@src/shared/workflow/model'
import type { SessionTemplate } from '@src/shared/workflow/templates'
import { feature, snapshot, ticket as buildTicket } from '@tests/unit/builders'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'

const titles = {
  inbox: 'Eingang',
  clarify: 'Kl\u00e4ren',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachpr\u00fcfen',
  closed: 'Geschlossen'
}
export const config = defaultConfig(titles, 'Bearbeite {{file}}', 'Feature {{name}} {{ticket}}', 'Board {{name}}')

/** Ein Ticket von Alpha mit Nummer, Pfad `.scratch/alpha/issues/<nummer>-t.md` und Titel `T<nummer>`. */
export function ticket(number: string, fields: Partial<Ticket> = {}): Ticket {
  return buildTicket({
    path: `.scratch/alpha/issues/${number}-t.md`,
    number,
    title: `T${number}`,
    hash: `h${number}`,
    ...fields
  })
}

/** #01 geschlossen, #02 bereit mit zwei Kriterien, #03 wartet auf Angaben und auf das fehlende #09. */
export function standardTickets(): Ticket[] {
  return [
    ticket('01', { title: 'Eins', status: 'resolved' }),
    ticket('02', {
      title: 'Zwei',
      statusText: 'ready-for-agent — mit Kommentar',
      criteria: [
        { label: 'a', checked: false },
        { label: 'b', checked: false }
      ]
    }),
    ticket('03', { title: 'Drei', status: 'needs-info', blockedBy: ['09'] })
  ]
}

export function template(id: string, fields: Partial<SessionTemplate>): SessionTemplate {
  return { id, origin: 'repo', name: id, description: '', entries: [], defaults: [], prompt: '', ...fields }
}

/** Setzt den Store auf das Board von Alpha. `ticketPath`: diese Details sind offen. */
export function openBoard(
  options: { tickets?: Ticket[]; features?: Feature[]; ticketPath?: string } = {}
): ReturnType<typeof useWorkflowStateStore> {
  const workflow = useWorkflowStateStore()
  workflow.config = config
  workflow.snapshot = snapshot({
    features: options.features ?? [feature({ description: 'Erstes Feature.' })],
    tickets: options.tickets ?? standardTickets()
  })
  useWorkflowNavigationStore().showBoard('alpha')
  workflow.ticketPath = options.ticketPath
  return workflow
}
