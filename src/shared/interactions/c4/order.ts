/**
 * Der Auftrag aus der Modellprüfung (agent-driven-interactions/52, specs/gestaltung-c4.md „MCP und Abnahme“:
 * „Hinweise übernehmen: request mit Modellstand, Auswahl, Text und gewünschtem Folgeschritt“). Rein und ohne Wurf.
 *
 * - Der Nutzer wählt Hinweise, kommentiert sie und schreibt den Auftrag; erst seine Bestätigung legt das Ereignis
 *   `request` mit `action: architecture_order` an, gebunden an die gezeigte Fassung. Es trägt Revision, Fassung, Sicht,
 *   je bestätigtem Hinweis ID, Art, Ziel und Anmerkung, dazu den Text. Sonst nichts: keine Quelle, kein Pfad.
 * - Welche Hinweise es gibt, rechnet der Hauptprozess aus der gezeigten Fassung (`findings.ts`); ein Hinweis, den
 *   die Rechnung nicht kennt, ist `known_option`, zweimal derselbe `unique_ids`.
 * - Dieselbe Bestätigung wie der letzte Auftrag der Fassung, auch mit neuer `eventId` (Neustart, Doppelklick), ergibt
 *   dasselbe Ereignis: Es gibt keinen zweiten Auftrag.
 * - Das Ereignis geht wie jede Rückfrage an die Session der Frage. Ein Ticket oder eine Datei entsteht daraus nicht.
 */
import * as v from 'valibot'
import { sameJson } from '../canonical-json'
import type { InteractionEvent } from '../events'
import { filledText, localIdSchema, type InteractionEventId } from '../ids'
import type { Interaction } from '../interaction'
import { firstRepeat } from '../quick/choice'
import { breach, type Refusal } from '../reasons'
import { C4_FINDING_KINDS, type C4Finding } from './findings'
import type { C4Model } from './model'

/** Die Aktion im Ereignis `request`. */
const ARCHITECTURE_ORDER = 'architecture_order'

const LIMITS = { picks: 50, note: 1_000, text: 4_000, id: 200 } as const

const findingIdSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(LIMITS.id))

/** Ein gewählter Hinweis mit der Anmerkung des Nutzers. */
const orderPickSchema = v.object({ id: findingIdSchema, note: v.exactOptional(filledText(LIMITS.note)) })
export const orderPicksSchema = v.pipe(v.array(orderPickSchema), v.minLength(1), v.maxLength(LIMITS.picks))
const orderTextSchema = filledText(LIMITS.text)
type OrderPick = v.InferOutput<typeof orderPickSchema>

export const orderDataSchema = v.object({
  revision: localIdSchema,
  version: v.pipe(v.number(), v.integer(), v.minValue(1)),
  viewId: localIdSchema,
  findings: v.pipe(
    v.array(
      v.object({
        id: findingIdSchema,
        kind: v.picklist(C4_FINDING_KINDS),
        target: localIdSchema,
        note: v.exactOptional(v.string())
      })
    ),
    v.minLength(1),
    v.maxLength(LIMITS.picks)
  ),
  text: v.string()
})
/** Was das Ereignis über den Auftrag festhält. */
export type OrderData = v.InferOutput<typeof orderDataSchema>

/** Die Auswahl im Rahmen zur gezeigten Fassung. */
export interface OrderInput {
  version: number
  eventId: InteractionEventId
  viewId: string
  picks: readonly OrderPick[]
  text: string
}

/** Die Daten des Ereignisses in der Reihenfolge der Hinweise; oder warum nicht. */
function orderData(
  model: C4Model,
  findings: readonly C4Finding[],
  { version, viewId, picks, text }: OrderInput
): OrderData | Refusal<'invalid_input'> {
  if (!model.views.some((view) => view.id === viewId)) return breach('/viewId', 'known_option')
  if (!v.is(orderPicksSchema, picks)) return breach('/picks', 'invalid_value')
  if (!v.is(orderTextSchema, text)) return breach('/text', 'required')
  const twice = firstRepeat(picks.map((pick) => pick.id))
  if (twice !== undefined) return breach(`/picks/${twice}/id`, 'unique_ids')
  const unknown = picks.findIndex((pick) => !findings.some((finding) => finding.id === pick.id))
  if (unknown >= 0) return breach(`/picks/${unknown}/id`, 'known_option')
  const noteOf = new Map(picks.map((pick) => [pick.id, pick.note]))
  const chosen = findings.flatMap(({ id, kind, target }) => {
    if (!noteOf.has(id)) return []
    const note = noteOf.get(id)
    return [{ id, kind, target, ...(note !== undefined && { note }) }]
  })
  return { revision: model.revision, version, viewId, findings: chosen, text }
}

const isOrderEvent = (event: InteractionEvent): event is Extract<InteractionEvent, { kind: 'request' }> =>
  event.kind === 'request' && event.payload.action === ARCHITECTURE_ORDER

/**
 * Die Übermittlung `request` zum Auftrag. Gibt es zur Fassung schon einen mit denselben Daten, kommt dessen `eventId`
 * zurück und `repeated`: Der Controller erkennt die Wiederholung und legt kein zweites Ereignis an.
 */
export function orderSubmission(
  interaction: Interaction,
  model: C4Model,
  findings: readonly C4Finding[],
  input: OrderInput
):
  | { submission: Record<string, unknown>; eventId: InteractionEventId; data: OrderData; repeated: boolean }
  | Refusal<'invalid_input'> {
  const data = orderData(model, findings, input)
  if ('reason' in data) return data
  const payload = { action: ARCHITECTURE_ORDER, data }
  // Nur der letzte Auftrag der Fassung zählt: Nach A, dann B ist A wieder ein neuer Auftrag.
  const last = interaction.events.findLast((event) => event.version === input.version && isOrderEvent(event))
  const known = last && sameJson(last.payload, payload) ? last : undefined
  const eventId = known?.eventId ?? input.eventId
  return {
    submission: { eventId, version: input.version, kind: 'request', payload },
    eventId,
    data,
    repeated: known !== undefined
  }
}
