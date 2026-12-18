import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { triggerSchema } from '../../../shared/workflows/triggers'
import { APP_FILES, type AppData } from '../../ports/app-data'

const text = v.pipe(v.string(), v.nonEmpty())
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const activation = v.strictObject({
  id: text,
  version: text,
  file: text,
  actor: text,
  environment: text,
  keys: v.array(text),
  trigger: triggerSchema,
  nonce: text,
  stamp: v.string(),
  completed: v.array(text),
  next: count,
  missed: count,
  status: v.picklist(['active', 'paused', 'waiting'])
})
const schema = v.strictObject({ actor: v.pipe(text, v.regex(/^human:[a-f0-9-]{36}$/)), entries: v.array(activation) })
export type Activation = v.InferOutput<typeof activation>
type Data = v.InferOutput<typeof schema>
const file = APP_FILES.workflowTriggers

function parse(value: unknown) {
  const result = v.safeParse(schema, value)
  if (!result.success) return undefined
  const keys = result.output.entries.map((e) => JSON.stringify([e.environment, e.id]))
  return new Set(keys).size === keys.length ? result.output : undefined
}

export function createActivations(data: AppData, environment: AbsolutePath) {
  function read() {
    const result = data.readChecked(file)
    if (!result.ok) return undefined
    if (result.value === undefined) return { actor: '', entries: [] }
    const current = parse(result.value)
    if (!current) return undefined
    return { actor: current.actor, entries: current.entries.filter((entry) => entry.environment === environment) }
  }
  function write(update: (project: Data) => boolean) {
    let saved = false
    try {
      if (!data.readChecked(file).ok) return false
      data.update(file, (value) => {
        const current: Data | undefined =
          value === undefined ? { actor: 'human:' + crypto.randomUUID(), entries: [] } : parse(value)
        if (!current || !update(current) || !v.is(schema, current)) return undefined
        saved = true
        return current
      })
      return saved
    } catch {
      return false
    }
  }
  function identify() {
    const current = read()
    if (!current || current.actor) return current
    return write(() => true) ? read() : undefined
  }
  function register(entry: Activation, expected: Activation[]) {
    return write((current) => {
      if (current.actor !== entry.actor) return false
      // Die Zyklusprüfung gilt nur für die gerade gelesene Menge. Zwei Fenster
      // dürfen gemeinsam keinen Kreis aus zwei einzeln erlaubten Regeln bauen.
      const currentProject = current.entries.filter((e) => e.environment === environment)
      if (currentProject.length !== expected.length || currentProject.some((e, i) => expected[i]?.nonce !== e.nonce))
        return false
      current.entries = current.entries.filter((item) => item.environment !== environment || item.id !== entry.id)
      current.entries.push(entry)
      return true
    })
  }
  function replace(entry: Activation, patch: Partial<Activation>) {
    const next = { ...entry, ...patch, nonce: crypto.randomUUID() }
    const stored = write((current) => {
      const index = current.entries.findIndex((item) => item.environment === environment && item.nonce === entry.nonce)
      if (index < 0 || current.actor !== entry.actor) return false
      current.entries[index] = next
      return true
    })
    return stored ? next : undefined
  }
  function remove(target: string) {
    return write((current) => {
      current.entries = current.entries.filter((item) => item.environment !== environment || item.file !== target)
      return true
    })
  }
  return { read, identify, register, replace, remove }
}
