/**
 * Anwendungsfall „Herausfinden, was Minimap kann“ (agenten-zugriff/39): `catalog.list` nennt jede Operation, die der
 * Aufrufer sieht, mit der verlangten Stufe; `catalog.describe` zu einer Kennung Schemas und Gründe. Beide lesen nur den
 * Katalog und filtern nicht nach der Stufe des Aufrufers (E184), damit er sieht, wofür er eine anfragen kann. Wer die
 * Stufe dafür nicht hat, bekommt eine Absage ohne Anfrage an den Nutzer. Rein.
 */
import * as v from 'valibot'
import { GRANT_LEVELS } from '../access'
import { COMMON_REASONS, defineOperation, REASON_EXIT_CODES } from '../define-operation'

/** Was beide Operationen über eine Operation sagen; `humanOnly` bis `destructive` sind ihre Merkmale (`traitsOf`). */
const entry = {
  id: v.string(),
  description: v.string(),
  kind: v.picklist(['call', 'stream']),
  effect: v.picklist(['read', 'navigate', 'write']),
  /** Die Stufe, die sie verlangt, nicht die des Aufrufers. */
  access: v.picklist(GRANT_LEVELS),
  humanOnly: v.boolean(),
  mcpTool: v.boolean(),
  stability: v.picklist(['stable', 'experimental']),
  destructive: v.boolean()
}

const jsonSchema = v.record(v.string(), v.unknown())
const reasonClasses = Object.keys(REASON_EXIT_CODES) as (keyof typeof REASON_EXIT_CODES)[]

export const catalogList = defineOperation({
  id: 'catalog.list',
  wholeProfile: true,
  useCase: 'find-out-what-minimap-can-do',
  access: 'view',
  asksForAccess: false,
  effect: 'read',
  needsApp: true,
  input: v.object({}),
  output: v.strictObject({ operations: v.array(v.strictObject(entry)) }),
  reasons: {},
  description:
    'Every operation of this API that exists for you right now, each with the access level it requires, also above ' +
    'the level you hold, and with its effect and traits. `catalog.describe` gives the schemas and reasons of one.'
})

export const catalogDescribe = defineOperation({
  id: 'catalog.describe',
  wholeProfile: true,
  useCase: 'find-out-what-minimap-can-do',
  access: 'view',
  asksForAccess: false,
  effect: 'read',
  needsApp: true,
  input: v.object({
    operation: v.pipe(v.string(), v.minLength(1), v.maxLength(128)),
    /** Auch das Schema der Antwort; es macht im Mittel den größten Teil aus, und die wenigsten brauchen es. */
    output: v.optional(v.boolean())
  }),
  output: v.strictObject({
    ...entry,
    input: jsonSchema,
    /** Nur mit `output: true`. Ein Strom nennt statt dessen `snapshot` und `change`. */
    output: v.optional(jsonSchema),
    snapshot: v.optional(jsonSchema),
    change: v.optional(jsonSchema),
    /** Jeder Grund, den sie geben kann, auch die allgemeinen, mit seiner Klasse. */
    reasons: v.record(v.string(), v.picklist(reasonClasses)),
    /** Ohne `output: true`: wie man das Schema der Antwort bekommt. */
    next: v.optional(v.string())
  }),
  reasons: { 'not-found': COMMON_REASONS['not-found'] },
  description:
    'One operation from `catalog.list`: its full description, its input as JSON Schema and every reason it can refuse ' +
    'with, each with its class. "output": true adds the schema of the answer (a stream has a snapshot and a change ' +
    'instead). not-found: no such operation exists for you.',
  example: { operation: 'view.show' }
})
