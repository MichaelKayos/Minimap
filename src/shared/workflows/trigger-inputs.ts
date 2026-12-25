/**
 * Daten des Ereignisses als Eingaben des Laufs (workflows/72): Der Auslöser `kind: 'event'` ordnet in `inputs` einem
 * Startfeld ein Feld der Nutzlast zu. Der Typ eines Nutzlastfelds kommt aus dem Schema des Ereignisses und muss dem des
 * Startfelds gleichen. Umgerechnet wird nichts: Eine Kennung wie die Nummer eines Pull Requests ist Text und bleibt es.
 */
import { asObject } from '../util/as-object'
import { confidential, type WorkflowField } from './settings'
import { isCoreName, payloadEntries } from './trigger-events'
import type { Trigger } from './triggers'

type EventTrigger = Extract<Trigger, { kind: 'event' }>
interface PayloadType {
  readonly type: string | undefined
  /** Das Feld kann in der Nutzlast fehlen. */
  readonly optional: boolean
}

const PLAIN: readonly unknown[] = ['string', 'number', 'boolean']
const OPTIONAL: readonly unknown[] = ['optional', 'exact_optional']

/** Der gemeinsame Typ der Wörter einer Auswahl. */
function choiceType(options: unknown): string | undefined {
  const types = new Set((Array.isArray(options) ? options : []).map((option: unknown) => typeof option))
  const [type] = types
  return types.size === 1 ? type : undefined
}

/** Der Typ eines Nutzlastfelds nach seinem Valibot-Schema; ohne Typ passt es zu keinem Startfeld. */
function payloadType(schema: unknown): PayloadType {
  const { type, wrapped, options } = asObject(schema)
  if (OPTIONAL.includes(type)) return { ...payloadType(wrapped), optional: true }
  if (type === 'picklist') return { type: choiceType(options), optional: false }
  return { type: typeof type === 'string' && PLAIN.includes(type) ? type : undefined, optional: false }
}

/** Ein Pflichtfeld ohne Vorgabe braucht ein Nutzlastfeld, das nie fehlt. */
function fits(field: WorkflowField, payload: PayloadType): boolean {
  if (payload.type !== field.type) return false
  return !(payload.optional && field.required && field.default === undefined)
}

/** Die Felder der Nutzlast des Ereignisses `name`, die das Startfeld `field` füllen können. */
export function fittingPayload(name: string, field: WorkflowField): string[] {
  if (!isCoreName(name) || confidential(field)) return []
  const entries = payloadEntries(name)
  return Object.keys(entries).filter((key) => fits(field, payloadType(entries[key])))
}

/**
 * Ob jede Zuordnung ein Startfeld der Definition und ein passendes Feld der Nutzlast nennt. Die Nutzlast von
 * `ext.<id>.*` kennt nur ihre Erweiterung; dort zählt das Startfeld, den Wert prüft der Start.
 */
export function fitsInputs(trigger: EventTrigger, startFields: readonly WorkflowField[]): boolean {
  return Object.entries(trigger.inputs ?? {}).every(([name, source]) => {
    const field = startFields.find((item) => item.name === name)
    if (!field || confidential(field)) return false
    return !isCoreName(trigger.event) || fittingPayload(trigger.event, field).includes(source)
  })
}
