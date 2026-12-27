import * as v from 'valibot'
import { relativePath } from '../workflow/paths'
import { ticketLocation } from '../workflow/markdown'
import { coreEventNames } from '../contract/events'
import { extEventNameSchema } from '../contract/events/extension'
import { fitsWhere } from '../contract/events/fits-where'
import { whereSchema } from '../contract/events/where'
import { PAYLOAD_FIELDS, PAYLOAD_KEY } from '../contract/events/define'
import { readFactsMarker } from './facts'
import { fieldName } from './settings'
import type { WorkflowDefinition } from './model'

const owner = v.optional(v.pipe(v.string(), v.regex(/^human:[a-z0-9-]+$/)))
const path = v.pipe(
  v.string(),
  v.maxLength(4096),
  v.check((value) => !!value && relativePath(value) === value)
)
const minutes = v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(525600))
const limit = v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(100))
const schedule = v.strictObject({
  kind: v.literal('schedule'),
  owner,
  minutes,
  limit,
  missed: v.picklist(['skip', 'latest', 'bounded', 'ask'])
})
const events = [
  v.strictObject({ kind: v.literal('file'), owner, path }),
  v.strictObject({
    kind: v.literal('ticket'),
    owner,
    path: v.pipe(
      path,
      v.check((value) => !!ticketLocation(value))
    )
  }),
  v.strictObject({
    kind: v.literal('feature'),
    owner,
    path: v.pipe(
      path,
      v.check((value) => value.endsWith('/spec.md'))
    )
  }),
  v.strictObject({ kind: v.literal('git'), owner })
]
export type WatchedEvent = v.InferOutput<(typeof events)[number]>
/**
 * Ein Ereignis des Katalogs (architecture/129): des Kerns, einer Kern-Erweiterung oder `ext.<id>.*`, mit dem Filter
 * `where` als Daten (`shared/contract/events/where.ts`). Der Filter muss zur Nutzlast passen (`fitsWhere`).
 */
const eventFields = {
  kind: v.literal('event'),
  owner,
  event: v.union([v.picklist(coreEventNames), extEventNameSchema]),
  where: v.optional(whereSchema)
}
const catalogEvent = v.pipe(
  v.strictObject(eventFields),
  v.check((value) => fitsWhere(value.event, value.where))
)
/**
 * Als Startauslöser liefert ein Ereignis auch Eingaben (workflows/72): `inputs` ordnet dem Namen eines Startfelds ein
 * Feld der Nutzlast zu. Hier zählt nur die Form; ob beide Felder da sind und ihre Typen passen, sagt `fitsInputs`
 * (`./trigger-inputs.ts`), weil die Startfelder in der Definition stehen.
 */
const startEvent = v.pipe(
  v.strictObject({
    ...eventFields,
    inputs: v.optional(
      v.pipe(v.record(fieldName, v.pipe(v.string(), v.regex(PAYLOAD_KEY))), v.maxEntries(PAYLOAD_FIELDS))
    )
  }),
  v.check((value) => fitsWhere(value.event, value.where))
)
export const triggerSchema = v.variant('kind', [
  ...events,
  startEvent,
  v.strictObject({ kind: v.literal('manual'), owner }),
  schedule,
  v.strictObject({ kind: v.literal('completion'), owner, workflowId: v.pipe(v.string(), v.regex(/^\S+$/)) })
])
/**
 * Warten auf eine benannte Entscheidung der Interaktionsseiten (agent-driven-interactions/22, Q47): `interactionId`
 * fest oder als `{{knoten.feld}}` aus einem früheren Schritt; frei gibt nur eine Antwort mit einer der Optionen
 * `approve` im Feld `field` (Vorgabe `optionId`), mit `version` nur auf dieser Fassung.
 */
const decisionWait = v.strictObject({
  kind: v.literal('decision'),
  interactionId: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(200)),
  field: v.optional(v.pipe(v.string(), v.regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/))),
  approve: v.pipe(v.array(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))), v.minLength(1), v.maxLength(20)),
  version: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1)))
})
export type DecisionWait = v.InferOutput<typeof decisionWait>
const timerWait = v.strictObject({ kind: v.literal('timer'), minutes })
/** Was der Monitor selbst beobachtet: Ereignisse im Projekt, des Katalogs und die Uhr (`triggers/wait.ts`). */
export const observedWaitSchema = v.variant('kind', [...events, catalogEvent, timerWait])
export type ObservedWait = v.InferOutput<typeof observedWaitSchema>
export const waitSchema = v.variant('kind', [...events, catalogEvent, timerWait, decisionWait])
export type Trigger = v.InferOutput<typeof triggerSchema>

/** Die Frage eines Warteknotens an die Uhr oder an ein Ereignis, nicht an einen Menschen (`main/workflows/triggers/wait.ts`). */
export const waitMarker = v.pipe(
  v.string(),
  v.parseJson(),
  v.strictObject({ wait: v.literal(true), stamp: v.string(), due: v.number() })
)
/** Eine Frage, die Minimap selbst beantwortet, auch die nach geprüften Bedingungen (workflows/73). */
export function automaticQuestion(text: string) {
  return v.is(waitMarker, text) || readFactsMarker(text) !== undefined
}

export function triggerOf(definition: WorkflowDefinition) {
  const start = definition.nodes.find((n) => n.kind === 'start' && !n.parentId)
  const parsed = v.safeParse(triggerSchema, start?.settings?.['trigger'] ?? { kind: 'manual' })
  return parsed.success ? parsed.output : undefined
}

/** Ein regulärer Poll darf bis zu 30 Sekunden später kommen. Die Rechnung ist
 * konstant, auch wenn die App monatelang geschlossen war. */
export function scheduleDue(trigger: Extract<Trigger, { kind: 'schedule' }>, next: number, now: number) {
  const interval = trigger.minutes * 60000
  const count = Math.max(0, Math.floor((now - next) / interval) + 1)
  const late = now - next > 30000
  if (!count || (late && trigger.missed === 'ask')) return { times: [], next, missed: count, late }
  const take = late ? { skip: 0, latest: 1, bounded: trigger.limit, ask: 0 }[trigger.missed] : 1
  const after = next + interval * count
  const length = Math.min(take, count)
  return { times: Array.from({ length }, (_, i) => after - (length - i) * interval), next: after, missed: 0, late }
}

export function detects(kind: WatchedEvent['kind'], previous: string, current: string) {
  if (previous === current) return false
  if (kind === 'ticket') return previous !== 'ready' && current === 'ready'
  if (kind === 'feature') return previous === 'missing' && current === 'exists'
  return current !== 'missing'
}
