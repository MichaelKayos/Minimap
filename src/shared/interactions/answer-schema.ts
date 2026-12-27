/**
 * Das optionale Nutzschema einer Interaktion (Q24): ein begrenzter, lokal
 * auswertbarer Ausschnitt von JSON Schema. Er prüft nur die strukturierte
 * Antwort (`answer` und die Antwortform von `correction`), nie eigenen Text.
 *
 * Erlaubt sind `type` (object, array, string, integer, number, boolean),
 * `properties`, `required`, `additionalProperties`, `items`, `minItems`,
 * `maxItems`, `uniqueItems`, `minLength`, `maxLength`, `minimum`, `maximum`,
 * `enum`, `const`, `title` und `description`; ein Knoten ohne `type` braucht
 * `enum` oder `const`. Jedes andere Schlüsselwort (`$ref`, `oneOf`, `pattern`,
 * `format` …) ist `unsupported`: keine fremden Verweise und keine fremden
 * regulären Ausdrücke. Die Wurzel ist ein Objekt. Tiefe und Knotenzahl sind
 * begrenzt (`limit_exceeded`); `get_capabilities` veröffentlicht die Grenzen.
 */
import * as v from 'valibot'
import { isRecord } from '../util/as-object'
import { canonicalJson } from './canonical-json'
import { breach, inputBreach, refuse, type Refusal } from './reasons'

const ANSWER_SCHEMA_LIMITS = {
  depth: 6,
  nodes: 200,
  properties: 50,
  enumValues: 100,
  text: 2_000,
  size: 100_000
} as const

type Scalar = string | number | boolean | null

interface Common {
  title?: string
  description?: string
  enum?: Scalar[]
  const?: Scalar
}

export type AnswerSchema =
  | (Common & {
      type: 'object'
      properties?: Record<string, AnswerSchema>
      required?: string[]
      additionalProperties?: boolean
    })
  | (Common & { type: 'array'; items?: AnswerSchema; minItems?: number; maxItems?: number; uniqueItems?: boolean })
  | (Common & { type: 'string'; minLength?: number; maxLength?: number })
  | (Common & { type: 'integer' | 'number'; minimum?: number; maximum?: number })
  | (Common & { type: 'boolean' })
  | (Common & { type?: undefined })

type NodeType = 'object' | 'array' | 'string' | 'integer' | 'number' | 'boolean' | 'none'

const scalar = v.union([v.string(), v.number(), v.boolean(), v.null()])
const text = v.pipe(v.string(), v.maxLength(ANSWER_SCHEMA_LIMITS.text))
const size = v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(ANSWER_SCHEMA_LIMITS.size)))
const bound = v.optional(v.pipe(v.number(), v.finite()))
/** Ein Feldname; Namen, die den Prototyp eines Objekts erreichen, sind keine. */
const propertyName = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(64),
  v.check((name) => !['__proto__', 'constructor', 'prototype'].includes(name))
)
const common = {
  title: v.optional(text),
  description: v.optional(text),
  enum: v.optional(v.pipe(v.array(scalar), v.minLength(1), v.maxLength(ANSWER_SCHEMA_LIMITS.enumValues))),
  const: v.optional(scalar)
}

/** Die Schlüsselwörter je Knotenart; Kinder prüft der Gang durch den Baum. */
const shapes: Readonly<Record<NodeType, v.GenericSchema>> = {
  object: v.strictObject({
    ...common,
    type: v.literal('object'),
    properties: v.optional(
      v.pipe(
        v.record(propertyName, v.unknown()),
        v.check((entries) => Object.keys(entries).length <= ANSWER_SCHEMA_LIMITS.properties)
      )
    ),
    required: v.optional(v.pipe(v.array(propertyName), v.maxLength(ANSWER_SCHEMA_LIMITS.properties))),
    additionalProperties: v.optional(v.boolean())
  }),
  array: v.strictObject({
    ...common,
    type: v.literal('array'),
    items: v.optional(v.unknown()),
    minItems: size,
    maxItems: size,
    uniqueItems: v.optional(v.boolean())
  }),
  string: v.strictObject({ ...common, type: v.literal('string'), minLength: size, maxLength: size }),
  integer: v.strictObject({ ...common, type: v.literal('integer'), minimum: bound, maximum: bound }),
  number: v.strictObject({ ...common, type: v.literal('number'), minimum: bound, maximum: bound }),
  boolean: v.strictObject({ ...common, type: v.literal('boolean') }),
  none: v.pipe(
    v.strictObject(common),
    v.check((node) => node.enum !== undefined || node.const !== undefined)
  )
}

const KEYWORDS: Readonly<Record<NodeType, readonly string[]>> = {
  object: ['type', 'properties', 'required', 'additionalProperties'],
  array: ['type', 'items', 'minItems', 'maxItems', 'uniqueItems'],
  string: ['type', 'minLength', 'maxLength'],
  integer: ['type', 'minimum', 'maximum'],
  number: ['type', 'minimum', 'maximum'],
  boolean: ['type'],
  none: []
}

const isNodeType = (value: string): value is NodeType => value !== 'none' && value in KEYWORDS

type Read = AnswerSchema | Refusal<'invalid_input' | 'unsupported' | 'limit_exceeded'>

/** Die Knotenart oder der Grund, warum `type` keine ist. */
function nodeType(raw: Record<string, unknown>, path: string): NodeType | Refusal<'invalid_input' | 'unsupported'> {
  if (raw['type'] === undefined) return 'none'
  if (typeof raw['type'] !== 'string') return breach(path + '/type', 'wrong_type')
  return isNodeType(raw['type']) ? raw['type'] : refuse('unsupported', path + '/type')
}

/** Zählt Knoten über den ganzen Baum, damit ein breites Schema die Grenze nicht umgeht. */
interface Walk {
  nodes: number
}

function readNode(raw: unknown, path: string, depth: number, walk: Walk): Read {
  if (!isRecord(raw)) return breach(path, 'wrong_type')
  walk.nodes += 1
  if (depth > ANSWER_SCHEMA_LIMITS.depth || walk.nodes > ANSWER_SCHEMA_LIMITS.nodes)
    return refuse('limit_exceeded', path)
  const type = nodeType(raw, path)
  if (typeof type !== 'string') return type
  const allowed = [...Object.keys(common), ...KEYWORDS[type]]
  const unknown = Object.keys(raw).find((key) => !allowed.includes(key))
  if (unknown !== undefined) return refuse('unsupported', path + '/' + unknown)
  const shape = v.safeParse(shapes[type], raw)
  if (!shape.success) return inputBreach(shape.issues, path)
  return readChildren(raw, path, depth, walk)
}

/** Die Felder eines Objektknotens als eigene Schlüssel, eingepackt: Ein Feld darf `reason` heißen. */
function readProperties(
  raw: Record<string, unknown>,
  path: string,
  depth: number,
  walk: Walk
): { fields: Record<string, AnswerSchema> } | Exclude<Read, AnswerSchema> {
  const fields: [string, AnswerSchema][] = []
  for (const [name, child] of Object.entries(raw)) {
    // Valibot überspringt `__proto__` in einem Record; hier wird er abgewiesen, nicht übergangen.
    if (!v.is(propertyName, name)) return breach(`${path}/properties/${name}`, 'invalid_value')
    const read = readNode(child, `${path}/properties/${name}`, depth + 1, walk)
    if ('reason' in read) return read
    fields.push([name, read])
  }
  return { fields: Object.fromEntries(fields) }
}

/** Liest `properties` und `items` und prüft, dass `required` nur bekannte Felder nennt. */
function readChildren(raw: Record<string, unknown>, path: string, depth: number, walk: Walk): Read {
  const node: Record<string, unknown> = { ...raw }
  if (isRecord(raw['properties'])) {
    const properties = readProperties(raw['properties'], path, depth, walk)
    if (!('fields' in properties)) return properties
    node['properties'] = properties.fields
  }
  const required = Array.isArray(raw['required']) ? raw['required'] : []
  const declared = isRecord(raw['properties']) ? raw['properties'] : {}
  if (required.some((name) => !Object.hasOwn(declared, String(name)))) return breach(path + '/required', 'known_option')
  if (raw['items'] !== undefined) {
    const items = readNode(raw['items'], path + '/items', depth + 1, walk)
    if ('reason' in items) return items
    node['items'] = items
  }
  return v.is(checkedNode, node) ? node : breach(path, 'invalid_value')
}

/**
 * Die Form eines ganzen Knotens mit seinen Kindern als Typ `AnswerSchema`. Grenzen,
 * Feldnamen und unbekannte Schlüsselwörter prüfen schon `shapes` und der Gang; das
 * hier bindet das Ergebnis an den Typ, ohne Cast.
 */
const checkedNode: v.GenericSchema<AnswerSchema> = v.lazy(() => {
  const shared = {
    title: v.exactOptional(v.string()),
    description: v.exactOptional(v.string()),
    enum: v.exactOptional(v.array(scalar)),
    const: v.exactOptional(scalar)
  }
  const count = v.exactOptional(v.number())
  return v.union([
    v.object({
      ...shared,
      type: v.literal('object'),
      properties: v.exactOptional(v.record(v.string(), checkedNode)),
      required: v.exactOptional(v.array(v.string())),
      additionalProperties: v.exactOptional(v.boolean())
    }),
    v.object({
      ...shared,
      type: v.literal('array'),
      items: v.exactOptional(checkedNode),
      minItems: count,
      maxItems: count,
      uniqueItems: v.exactOptional(v.boolean())
    }),
    v.object({ ...shared, type: v.literal('string'), minLength: count, maxLength: count }),
    v.object({ ...shared, type: v.picklist(['integer', 'number']), minimum: count, maximum: count }),
    v.object({ ...shared, type: v.literal('boolean') }),
    v.object({ ...shared, type: v.exactOptional(v.undefined()) })
  ])
})

/** Das Nutzschema aus einer Eingabe; `base` ist der Pfad des Felds (etwa `/schema`). */
export function readAnswerSchema(raw: unknown, base = '/schema'): Read {
  const read = readNode(raw, base, 1, { nodes: 0 })
  if ('reason' in read) return read
  return read.type === 'object' ? read : breach(base + '/type', 'allowed_value')
}

type Problem = Refusal<'invalid_input'> | undefined

/** Eine Antwort, die das eigene Nutzschema ablehnt (46: mit Regel wie jeder Fehler des Kurzformats). */
const wrong = (path: string): Refusal<'invalid_input'> => breach(path, 'invalid_value')

function checkObject(schema: Extract<AnswerSchema, { type: 'object' }>, value: unknown, path: string): Problem {
  if (!isRecord(value)) return wrong(path)
  const properties = schema.properties ?? {}
  const missing = (schema.required ?? []).find((name) => !Object.hasOwn(value, name))
  if (missing !== undefined) return wrong(`${path}/${missing}`)
  for (const [name, item] of Object.entries(value)) {
    const child = Object.hasOwn(properties, name) ? properties[name] : undefined
    if (child === undefined) {
      if (schema.additionalProperties === false) return wrong(`${path}/${name}`)
      continue
    }
    const problem = checkAnswer(child, item, `${path}/${name}`)
    if (problem) return problem
  }
  return undefined
}

function checkArray(schema: Extract<AnswerSchema, { type: 'array' }>, value: unknown, path: string): Problem {
  if (!Array.isArray(value)) return wrong(path)
  if (value.length < (schema.minItems ?? 0) || value.length > (schema.maxItems ?? Infinity)) return wrong(path)
  if (schema.uniqueItems && new Set(value.map(canonicalJson)).size !== value.length) return wrong(path)
  const items = schema.items
  if (items === undefined) return undefined
  for (const [index, item] of value.entries()) {
    const problem = checkAnswer(items, item, `${path}/${index}`)
    if (problem) return problem
  }
  return undefined
}

const within = (value: number, low = -Infinity, high = Infinity): boolean => value >= low && value <= high

const isNumber = (value: unknown, integer: boolean): value is number =>
  typeof value === 'number' && (integer ? Number.isSafeInteger(value) : Number.isFinite(value))

/** Die Art eines Knotens ohne Kinder; `true`, wenn der Wert passt. */
function fitsLeaf(schema: AnswerSchema, value: unknown): boolean {
  switch (schema.type) {
    case 'string':
      return typeof value === 'string' && within(value.length, schema.minLength, schema.maxLength)
    case 'integer':
    case 'number':
      return isNumber(value, schema.type === 'integer') && within(value, schema.minimum, schema.maximum)
    case 'boolean':
      return typeof value === 'boolean'
    case 'object':
    case 'array':
    case undefined:
      return true
  }
}

/**
 * Prüft eine strukturierte Antwort gegen das Nutzschema; `undefined`, wenn sie
 * passt, sonst `invalid_input` mit dem Pfad in der Antwort (ohne ihren Inhalt).
 */
export function checkAnswer(schema: AnswerSchema, value: unknown, path = ''): Problem {
  if (schema.const !== undefined && value !== schema.const) return wrong(path)
  if (schema.enum !== undefined && !schema.enum.some((item) => item === value)) return wrong(path)
  if (schema.type === 'object') return checkObject(schema, value, path)
  if (schema.type === 'array') return checkArray(schema, value, path)
  return fitsLeaf(schema, value) ? undefined : wrong(path)
}
