import * as v from 'valibot'
import type { Refused } from '../file-problem'
import { isRecord } from '../util/as-object'

function unique(names: string[]): boolean {
  return new Set(names).size === names.length
}

const name = v.pipe(v.string(), v.regex(/^[a-zA-Z][a-zA-Z0-9_-]*(?:\.[a-zA-Z0-9_-]+)*$/))
const version = v.strictObject({
  major: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  minor: v.pipe(v.number(), v.safeInteger(), v.minValue(0))
})
const field = v.strictObject({ name, type: v.picklist(['string', 'boolean', 'number']) })
const names = v.pipe(v.array(name), v.check(unique))
const definition = v.strictObject({
  owner: name,
  name,
  kind: v.picklist(['component', 'system']),
  version,
  schema: v.pipe(
    v.array(field),
    v.check((fields) => unique(fields.map((item) => item.name)))
  ),
  inputs: names,
  outputs: names,
  capabilities: names
})
type Definition = v.InferOutput<typeof definition>

const envelope = v.pipe(v.string(), v.parseJson(), v.object({ id: v.string(), version, payload: v.custom(isRecord) }))
const scalars = { string: v.string(), boolean: v.boolean(), number: v.pipe(v.number(), v.finite()) }
type Payload = { raw: string } & (
  | { values: Record<string, string | boolean | number> }
  | Refused<'invalid-payload' | 'unknown-id' | 'unsupported-version'>
)

export function createEcsRegistry() {
  const active = new Map<string, Definition>()
  return {
    // Der Aufrufer kennt den Anbieter unabhängig vom Inhalt des Pakets.
    register(
      owner: string,
      batch: unknown
    ): { ok: true } | Refused<'invalid-definition' | 'wrong-owner' | 'unsupported-version' | 'duplicate-id'> {
      const parsed = v.safeParse(v.array(definition), batch)
      if (!parsed.success) return { reason: 'invalid-definition' }
      const pending = new Map<string, Definition>()
      for (const item of parsed.output) {
        if (item.owner !== owner) return { reason: 'wrong-owner' }
        if (item.version.major !== 1) return { reason: 'unsupported-version' }
        const id = owner + ':' + item.name
        if (active.has(id) || pending.has(id)) return { reason: 'duplicate-id' }
        pending.set(id, item)
      }
      for (const [id, item] of pending) active.set(id, item)
      return { ok: true }
    },
    find(id: string) {
      return structuredClone(active.get(id))
    },
    // Zum unveränderten Speichern immer raw verwenden. Die Sicht enthält nur bekannte Felder.
    read(raw: string): Payload {
      const parsed = v.safeParse(envelope, raw)
      if (!parsed.success) return { raw, reason: 'invalid-payload' }
      const { id, version, payload } = parsed.output
      const item = active.get(id)
      if (!item) return { raw, reason: 'unknown-id' }
      if (version.major !== item.version.major) return { raw, reason: 'unsupported-version' }
      const fields = Object.fromEntries(item.schema.map(({ name, type }) => [name, scalars[type]]))
      const data = v.safeParse(v.object(fields), payload)
      return data.success ? { raw, values: data.output } : { raw, reason: 'invalid-payload' }
    }
  }
}
