/**
 * Was „Neues Ticket“ und „Neuer Bug“ an den Hauptprozess schicken und was der
 * Dialog sagt, wenn das Anlegen nicht klappt. Ohne Seiteneffekte, damit es
 * sich ohne Oberfläche prüfen lässt.
 */
import type { Messages } from '../../../../shared/i18n'
import type { CreateResult } from '../../../../shared/workflow/model'

/** Die Felder des Dialogs. `images` nur beim Bug. */
export interface NewTicketFields<Image> {
  bug: boolean
  feature: string
  title: string
  type: string
  description: string
  actual: string
  expected: string
  steps: string
  images: Image[]
}

/**
 * Die Angaben für `createTicket`. Ein Bug hat den Typ `bug`, „Was passiert“ als
 * Beschreibung und seine drei Abschnitte; Bilder nur, wenn es welche gibt.
 */
export function newTicketInput<Image>(fields: NewTicketFields<Image>) {
  const { feature, actual, expected, steps, images } = fields
  const title = fields.title.trim()
  if (!fields.bug) return { feature, title, type: fields.type, description: fields.description }
  return {
    feature, title, type: 'bug', description: actual,
    bug: { actual, expected, steps },
    ...(images.length ? { images } : {})
  }
}

/** Was der Dialog sagt, wenn kein Ticket entstand. */
export function createProblem(result: Exclude<CreateResult, { kind: 'created' }>, workflow: Messages['workflow']): string {
  if (result.kind === 'failed') return workflow.ticket.writeFailed(result.message)
  const reasons: Partial<Record<Extract<CreateResult, { kind: 'invalid' }>['reason'], string>> = {
    sunset: workflow.sunset.newTicket,
    image: workflow.images.invalid,
    root: workflow.newFeature.invalidRoot
  }
  return (result.kind === 'invalid' ? reasons[result.reason] : undefined) ?? workflow.newTicket.invalidTitle
}
