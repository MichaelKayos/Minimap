/**
 * Die Eingaben eines Laufs aus dem Ereignis, das ihn auslöst (workflows/72). Sofort empfangene und nachgeholte
 * Ereignisse gehen denselben Weg. Die Werte sind Daten: Sie stehen nur unter `start.<feld>`.
 */
import type { CoreEvent } from '../../../shared/contract/events'
import type { EngineValues } from '../../../shared/workflows/engine'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { triggerOf } from '../../../shared/workflows/triggers'
import { asObject } from '../../../shared/util/as-object'
import { inputs } from '../monitor/inputs'

function mapping(definition: WorkflowDefinition): Record<string, string> {
  const trigger = triggerOf(definition)
  return (trigger?.kind === 'event' && trigger.inputs) || {}
}

/** Die Werte vor dem Ereignis: Was der Auslöser liefert, darf fehlen, jede andere Pflichteingabe nicht. */
export function valuesBefore(definition: WorkflowDefinition) {
  return inputs(definition, {}, Object.keys(mapping(definition)))
}

/** Nur was das Ereignis bringt, ohne Vorgaben; `undefined`, wenn ein Wert kein einfacher ist. */
export function valuesOf(definition: WorkflowDefinition, signal: CoreEvent | undefined): EngineValues | undefined {
  const payload = asObject(signal?.payload)
  const values: EngineValues = {}
  for (const [name, source] of Object.entries(mapping(definition))) {
    const value = Object.hasOwn(payload, source) ? payload[source] : undefined
    if (value === undefined) continue
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') return undefined
    values['start.' + name] = value
  }
  return values
}
