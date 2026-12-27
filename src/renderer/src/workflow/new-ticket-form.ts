/**
 * Regeln von „Neues Ticket“ und „Neuer Bug“ ohne Vue: was noch fehlt, die
 * Datei, die entstehen wird, die Anfrage an den Hauptprozess und was ein
 * Ergebnis, das nicht „angelegt“ ist, dem Dialog sagt. Ohne Seiteneffekte.
 */
import { fileProblemMessage } from '../errors/readable-error'
import type { Messages } from '../../../shared/i18n'
import { nextNumber } from '../../../shared/workflow/board'
import { freeFolder } from '../../../shared/workflow/import/bucket'
import { folderSlug } from '../../../shared/workflow/new-markdown'
import type { CreateResult, Feature, TicketImage } from '../../../shared/workflow/model'

/** Ein Bild für die Anfrage: die Bytes stammen aus `File.arrayBuffer()`, also aus einem gewöhnlichen ArrayBuffer. */
interface RequestImage {
  type: TicketImage['type']
  data: Uint8Array<ArrayBuffer>
}

export interface TicketFields {
  title: string
  type: string
  /** Die Beschreibung eines Tickets; bei einem Bug leer, dort gilt `actual`. */
  description: string
  actual: string
  expected: string
  steps: string
}

/** Pflichtfelder, die noch leer sind: der Titel, bei einem Bug dazu „Was passiert“. */
type MissingField = 'title' | 'actual'

export function missingFields(fields: Pick<TicketFields, 'title' | 'actual'>, bug: boolean): MissingField[] {
  return [
    ...(fields.title.trim() ? [] : ['title' as const]),
    ...(bug && !fields.actual.trim() ? ['actual' as const] : [])
  ]
}

/** Erst wenn schon etwas eingetragen ist, sagt der Fuß, was noch fehlt. */
export function startedTyping(
  fields: Pick<TicketFields, 'title' | 'description' | 'actual' | 'expected' | 'steps'>
): boolean {
  return [fields.title, fields.description, fields.actual, fields.expected, fields.steps].some(
    (value) => !!value.trim()
  )
}

/** Die Datei, wie der Hauptprozess sie benennt: nächste Nummer und Titel (write.ts). */
export function ticketResultPath(featurePath: string | undefined, numbers: readonly string[], title: string): string {
  return `${featurePath ?? ''}/issues/${nextNumber(numbers)}-${folderSlug(title) || 'ticket'}.md`
}

/**
 * Der Ordner, in dem ein neues Ticket entsteht (releases/09): der des Features `id`, mit `null` der des Features „Ohne
 * Feature“; fehlt es, der Ordner, den der Hauptprozess dafür anlegt (`ensureWithoutFeature`), unter `root`.
 */
export function newTicketFolder(
  features: readonly Pick<Feature, 'id' | 'path' | 'withoutFeature'>[],
  id: string | null,
  root: string,
  withoutFeature: string
): { id: string; path: string } {
  const known = features.find((one) => (id === null ? one.withoutFeature : one.id === id))
  if (known) return { id: known.id, path: known.path }
  const folder = id ?? freeFolder(withoutFeature, new Set(features.map((one) => one.id.toLowerCase())))
  return { id: folder, path: `${root}/${folder}` }
}

/** Wie der Knopf heißt: beim Schreiben „Wird angelegt“, mit Session die Vorlage, sonst „Anlegen“. */
type SubmitLabel = 'busy' | 'template' | 'create'

export function submitLabelKind(busy: boolean, startSession: boolean, hasTemplate: boolean): SubmitLabel {
  return busy ? 'busy' : startSession && hasTemplate ? 'template' : 'create'
}

/** Die Anfrage an den Hauptprozess; Bilder nur bei einem Bug und nur, wenn es welche gibt. */
export function createTicketRequest(
  feature: string | null,
  fields: TicketFields,
  bug: boolean,
  images: readonly RequestImage[]
) {
  if (!bug) return { feature, title: fields.title.trim(), type: fields.type, description: fields.description }
  return {
    feature,
    title: fields.title.trim(),
    type: 'bug',
    description: fields.actual,
    bug: { actual: fields.actual, expected: fields.expected, steps: fields.steps },
    ...(images.length ? { images: images.map(({ type, data }) => ({ type, data })) } : {})
  }
}

/**
 * Mit dem Haken „Session starten“ startet gleich eine Session am neuen Ticket, aus dem Dialog
 * `entry` mit der Vorlage `choice` (workflow-board/53); ohne Haken nichts.
 */
export function ticketStart<Entry extends string, Choice>(
  startNow: boolean,
  entry: Entry,
  choice: Choice
): { entry: Entry; choice: Choice } | undefined {
  return startNow ? { entry, choice } : undefined
}

/** Was der Dialog sagt, wenn kein Ticket entstand. */
export function createProblem(
  result: Exclude<CreateResult, { kind: 'created' }>,
  workflow: Messages['workflow']
): string {
  if (result.kind === 'failed') return workflow.ticket.writeFailed(fileProblemMessage(result))
  const reasons: Partial<Record<Extract<CreateResult, { kind: 'invalid' }>['reason'], string>> = {
    sunset: workflow.sunset.newTicket,
    image: workflow.images.invalid,
    root: workflow.newFeature.invalidRoot
  }
  return (result.kind === 'invalid' ? reasons[result.reason] : undefined) ?? workflow.newTicket.invalidTitle
}
