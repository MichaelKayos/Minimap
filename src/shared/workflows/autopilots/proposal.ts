/**
 * Der Vorschlag eines Agenten für einen Autopiloten (workflows/78), wie Ablage, Ansicht und Agenten-API ihn kennen. Er
 * nennt nur seine Quelle, nie eine Definition oder Rechte: Beides liest erst der Dialog, in dem ein Mensch einschaltet.
 */
import * as v from 'valibot'
import { dailyStarts, parallelRuns } from '../../contract/workflow-runs'
import { triggerSchema, type Trigger } from '../triggers'

export type EventTrigger = Extract<Trigger, { kind: 'event' }>

const text = v.pipe(v.string(), v.nonEmpty())
const eventTrigger = v.pipe(
  triggerSchema,
  v.check((trigger) => trigger.kind === 'event')
) as v.GenericSchema<unknown, EventTrigger>

/** Ein Vorschlag im Fenster; `proposer` ist der Name, unter dem Minimap den Agenten kennt. */
export const proposalSchema = v.object({
  proposer: text,
  id: text,
  /** Steigt mit jeder Änderung des Agenten: Verworfen wird nur, was der Mensch sah. */
  revision: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  name: text,
  source: v.object({ kind: v.picklist(['template', 'workflow']), id: text }),
  trigger: eventTrigger,
  parallel: parallelRuns,
  startsPerDay: v.optional(dailyStarts),
  /** „Vorhandene aufnehmen“ (workflows/86): Ohne den Klick eines Menschen gilt es nicht. */
  existing: v.optional(v.boolean())
})
export type AutopilotProposal = v.InferOutput<typeof proposalSchema>
