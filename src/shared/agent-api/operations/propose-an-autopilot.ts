/**
 * Der Anwendungsfall „Einen Autopiloten vorschlagen“ (workflows/78): `autopilots.events` nennt die Ereignisse mit
 * ihren Feldern, `autopilots.list` Autopiloten, Vorlagen, Workflows und offene Vorschläge, `autopilots.propose` legt
 * einen Vorschlag an oder ersetzt einen eigenen, `autopilots.withdraw` zieht ihn zurück.
 *
 * Ein Vorschlag wirkt nicht: Einschalten kann nur ein Mensch im Dialog. Darum nimmt keine Eingabe eine Definition,
 * einen Zustand oder Rechte an, und keine Operation schaltet ein, aus oder veröffentlicht. Vorschlagen und Zurückziehen
 * verlangen die Stufe Steuern, weil sie etwas ins Fenster des Menschen legen. Die Liste verlangt Sehen wie andere
 * Projektinhalte, die Ereignisse nur Ansicht: Sie nennen den öffentlichen Katalog (Zielarchitektur, E259). Rein, ohne
 * den Ereigniskatalog.
 */
import * as v from 'valibot'
import {
  MOST_PARALLEL,
  MOST_PROPOSALS,
  MOST_STARTS_PER_DAY,
  PROPOSAL_SIZE,
  STARTS_PER_DAY
} from '../../workflows/autopilots/limits'
import { wholeRecord } from '../../util/whole-record'
import { eventFieldsSchema } from './look-up-events'
import { COMMON_REASONS, defineOperation } from '../define-operation'

/** Die eigenen Gründe des Anwendungsfalls; wie der Agent sie behebt, steht in der Beschreibung von `propose`. */
export const AUTOPILOT_REASONS = {
  'unknown-source': 'other',
  'unknown-event': 'other',
  'invalid-filter': 'other',
  'invalid-inputs': 'other',
  'missing-inputs': 'other',
  'invalid-pull-options': 'other',
  'invalid-workflow': 'other',
  'not-unattended': 'other',
  'could-loop': 'other',
  sensitive: 'other',
  'invalid-name': 'other',
  'name-taken': 'other',
  'too-many-proposals': 'other',
  'proposal-too-large': 'other',
  'not-own': 'other',
  unavailable: 'other',
  'not-found': COMMON_REASONS['not-found']
} as const

const useCase = 'propose-an-autopilot'
const short = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const text = v.pipe(v.string(), v.maxLength(500))
const parallel = v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(MOST_PARALLEL))
const startsPerDay = v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(MOST_STARTS_PER_DAY))
/** `wholeRecord`: Fiele eine Bedingung still weg, löste der Vorschlag öfter aus, als der Agent wollte. */
const where = wholeRecord(v.string(), v.union([text, v.strictObject({ prefix: text })]))
const inputs = wholeRecord(v.string(), v.string())
/** Locker in Namen und Werten, damit ein falsches Feld seinen eigenen Grund bekommt statt `invalid-input`. */
const trigger = v.strictObject({ event: short, where: v.optional(where), inputs: v.optional(inputs) })

/** Der Auslöser eines vorhandenen Workflows kann auch ein Zeitplan oder eine Datei sein. */
const anyTrigger = v.looseObject({ kind: v.string() })
const doneWhen = v.array(v.string())
const startFields = v.array(v.strictObject({ name: v.string(), type: v.string(), required: v.boolean() }))
const source = v.strictObject({
  id: v.string(),
  name: v.string(),
  trigger: v.optional(anyTrigger),
  startFields,
  doneWhen
})

export const autopilotEvents = defineOperation({
  id: 'autopilots.events',
  useCase,
  access: 'view',
  effect: 'read',
  needsApp: true,
  mcpTool: true,
  input: v.object({}),
  output: v.strictObject({
    events: v.array(
      v.strictObject({
        event: v.string(),
        summary: v.string(),
        fields: eventFieldsSchema
      })
    )
  }),
  reasons: { unavailable: AUTOPILOT_REASONS.unavailable },
  description:
    'Lists the events an autopilot can start on, with one sentence each and the payload fields you can filter by. ' +
    '"values" are the only words a field takes; "valuesFrom" says that the project defines them (columns of the ' +
    'board, labels of its pull requests). Events of an extension that is switched off are missing. ' +
    'Use the names with autopilots_propose.'
})

export const autopilotList = defineOperation({
  id: 'autopilots.list',
  useCase,
  access: 'see',
  effect: 'read',
  needsApp: true,
  mcpTool: true,
  input: v.object({}),
  output: v.strictObject({
    autopilots: v.array(
      v.strictObject({
        id: v.string(),
        name: v.string(),
        state: v.picklist(['waiting', 'running', 'needs-you', 'halted', 'paused', 'off']),
        reason: v.optional(v.string()),
        trigger: anyTrigger,
        parallel: v.number(),
        startsPerDay: v.optional(v.number()),
        doneWhen
      })
    ),
    templates: v.array(source),
    workflows: v.array(source),
    proposals: v.array(
      v.strictObject({
        id: v.string(),
        name: v.string(),
        proposer: v.string(),
        own: v.boolean(),
        template: v.optional(v.string()),
        workflow: v.optional(v.string()),
        trigger: anyTrigger,
        parallel: v.number(),
        startsPerDay: v.optional(v.number()),
        existing: v.optional(v.boolean())
      })
    )
  }),
  reasons: { unavailable: AUTOPILOT_REASONS.unavailable },
  description:
    'Lists the autopilots of your environment (trigger with filter, state, what ends a run), the templates and ' +
    'published workflows a new one can be made from, and the open proposals that wait for the human. "startFields" ' +
    'are the inputs a run needs; "own" marks the proposals you may change or withdraw. Read it before you propose.'
})

export const autopilotPropose = defineOperation({
  id: 'autopilots.propose',
  useCase,
  access: 'control',
  effect: 'write',
  needsApp: true,
  mcpTool: true,
  input: v.strictObject({
    name: short,
    template: v.optional(short),
    workflow: v.optional(short),
    trigger: v.optional(trigger),
    parallel: v.optional(parallel),
    startsPerDay: v.optional(startsPerDay),
    existing: v.optional(v.boolean()),
    proposal: v.optional(short)
  }),
  output: v.strictObject({
    proposal: v.string(),
    trigger: anyTrigger,
    parallel: v.number(),
    startsPerDay: v.optional(v.number()),
    existing: v.optional(v.boolean())
  }),
  reasons: AUTOPILOT_REASONS,
  description:
    'Proposes an autopilot to the human. Nothing starts: only the human can switch it on, after seeing its trigger ' +
    'and rights. Give a name and exactly one source from autopilots_list: "template" or "workflow" (their id). ' +
    'Without "trigger" the source keeps its own; with it you set all of {event, where, inputs}: "event" from ' +
    'autopilots_events, "where" maps a payload field to a value or {"prefix": "…"}, "inputs" maps a start field to ' +
    `a payload field (same names map by themselves). "parallel" is the most runs at once, 1 to ${MOST_PARALLEL}, ` +
    'default 1. Two options only for an event of a pull request: "startsPerDay", the most starts in 24 hours, 1 to ' +
    `${MOST_STARTS_PER_DAY}, default ${STARTS_PER_DAY}; "existing": true also takes the open pull requests that match ` +
    'already (not for merged, review-submitted or commit-pushed). With "proposal" (an id of your own) it replaces that proposal completely. ' +
    'Refusals: unknown-source: not exactly one source, or no such id. unknown-event: no such event, its extension ' +
    'is off, or the source starts on no event and you gave none. invalid-filter: a field or value the event does not ' +
    'have. invalid-inputs: a start field or payload field that does not exist or has another type. missing-inputs: a ' +
    'required start field has no payload field; map it or pick another event. invalid-pull-options: ' +
    '"startsPerDay" or "existing" does not fit the event. invalid-workflow: the workflow has ' +
    'errors the human must fix. not-unattended: no agent provider here starts without a human. could-loop: its own ' +
    'work could trigger it again; pick another event. sensitive: remove what looks like a secret. invalid-name: not ' +
    'usable as a file name. name-taken: pick another name. ' +
    `too-many-proposals: ${MOST_PROPOSALS} are open; withdraw one of yours. proposal-too-large: over ${PROPOSAL_SIZE} ` +
    'characters. not-found: no such proposal. not-own: another agent made it.'
})

export const autopilotWithdraw = defineOperation({
  id: 'autopilots.withdraw',
  useCase,
  access: 'control',
  effect: 'write',
  needsApp: true,
  mcpTool: true,
  input: v.strictObject({ proposal: short }),
  output: v.strictObject({ proposal: v.string() }),
  reasons: {
    'not-found': AUTOPILOT_REASONS['not-found'],
    'not-own': AUTOPILOT_REASONS['not-own'],
    unavailable: AUTOPILOT_REASONS.unavailable
  },
  description:
    'Withdraws an open proposal of yours (its id from autopilots_list). An autopilot the human already switched on ' +
    'stays as it is. not-found: no such proposal. not-own: another agent made it.'
})
