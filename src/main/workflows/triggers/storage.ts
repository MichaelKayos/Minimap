import type * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import type { activations } from '../../ports/workflow-profile'
import type { WorkflowProfile } from '../../ports/workflow-profile'

import type { EventSink } from '../../ports/event-sink'
import type { PayloadOf } from '../../../shared/contract/events'
type Data = v.InferOutput<typeof activations>
export type Activation = Data['entries'][number]

function parse(value: Data) {
  const keys = value.entries.map((e) => JSON.stringify([e.environment, e.id]))
  return new Set(keys).size === keys.length ? value : undefined
}

type State = PayloadOf<'workflow.activation-changed'>['state']
type Workflow = PayloadOf<'workflow.activation-changed'>['workflow']

/** Der Zustand je Workflow dieser Umgebung; `waiting` (Nachholen wartet auf eine Entscheidung) löst nicht aus. */
function statesOf(entries: readonly Activation[], environment: AbsolutePath) {
  const local = entries.filter((entry) => entry.environment === environment)
  return new Map(local.map((entry) => [entry.id, entry.status === 'active' ? 'active' : 'paused'] as const))
}

/** Was sich je Workflow geändert hat; ein entfernter ist `off`. */
function changes(before: Map<string, State>, after: Map<string, State>): Array<[string, State]> {
  const result: Array<[string, State]> = []
  for (const [id, state] of after) if (before.get(id) !== state) result.push([id, state])
  for (const id of before.keys()) if (!after.has(id)) result.push([id, 'off'])
  return result
}

export function createActivations(
  data: WorkflowProfile,
  environment: AbsolutePath,
  events?: Pick<EventSink, 'publish'>
) {
  function read() {
    const result = data.triggers.read()
    if ('reason' in result) return undefined
    if (result.value === undefined) return { actor: '', entries: [] }
    const current = parse(result.value)
    if (!current) return undefined
    return { actor: current.actor, entries: current.entries.filter((entry) => entry.environment === environment) }
  }
  function write(update: (project: Data) => boolean) {
    let changed: Array<[string, State]> = []
    const saved = data.triggers.change((value) => {
      const current = value === undefined ? { actor: 'human:' + crypto.randomUUID(), entries: [] } : parse(value)
      if (!current) return undefined
      const before = statesOf(current.entries, environment)
      if (!update(current)) return undefined
      changed = changes(before, statesOf(current.entries, environment))
      return current
    })
    if (saved !== 'saved') return false
    for (const [workflow, state] of changed)
      events?.publish('workflow.activation-changed', { environment, workflow: workflow as Workflow, state })
    return true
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
