import { computed, ref, watch } from 'vue'
import { recordAction, records } from './eintraege'
import * as v from 'valibot'
import inventory from './inventar.json'
import { allTickets, parts } from './workflow-modell'
import { builtin, evaluate, probes, type Rule } from './graph'

export const copyRule = ref<Rule>()
export const gates = ref<number[]>([])
export const events = Object.keys(inventory.catalog)
export const eventLinks: Record<string, { file: string; line: number }> = inventory.catalog
export const snapshots = {
  local: inventory.baseline,
  branch: inventory.events,
  access: '1049c9e15c9eb707b11f334ebe2de244acfe634d',
  skills: '0facb268154e83d73b793fa8881676b2f4f317d9'
}
export type Snapshot = keyof typeof snapshots
export const sources = (snapshot: Snapshot) => inventory[snapshot]
export const siteUrl = (snapshot: Snapshot, file: string, line = 1) =>
  'https://github.com/MichaelKayos/Minimap/blob/' + snapshots[snapshot] + '/' + file + '#L' + line

// Der Vorschlag läuft lokal mit festen Regeln und führt keinen Modellaufruf aus.
export function suggest(idea: string) {
  const git = /git|branch|commit|pull request/i.test(idea)
  const file = /datei|file|dokument|speicher/i.test(idea)
  const session = /session|sitzung/i.test(idea)
  const event = git ? 'git.head-moved' : file ? 'files.changed' : session ? 'session.run-finished' : 'ticket.created'
  const watcher = git
    ? 'git/checkout-watch'
    : file
      ? 'explorer/watch'
      : session
        ? 'sessions/native-sessions'
        : 'workflow/watch'
  const ids = [20, 14]
  if (/agent|ki |ai /i.test(idea)) ids.push(21)
  if (/freigabe|bestätig|review|approval/i.test(idea)) ids.push(40)
  if (git) ids.push(19)
  if (/prüfung|prüfen|test|validier/i.test(idea)) ids.push(5)
  if (/skill/i.test(idea)) ids.push(29, 30)
  if (/meld|inbox|benachrichtig|notify/i.test(idea)) ids.push(17)
  if (/autopilot/i.test(idea)) ids.push(24)
  ids.push(16)
  return { idea, event, watcher: 'src/main/' + watcher + '.ts', runtime: 'src/main/workflows/executor.ts', ids }
}
const initial = suggest('Bei einem neuen Ticket den Agenten prüfen lassen und vor der Freigabe auf mein Review warten.')
export const model = ref({ ...initial })
export const revision = ref(1)
const name = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(100))
const blockSchema = v.strictObject({ entity: name, component: name, system: name })
type UserBlock = v.InferOutput<typeof blockSchema> & { id: number }
export const custom = ref<UserBlock[]>([])
export const blocks = computed(() => [
  ...allTickets.map((item) => ({ id: item.id, ...parts(item.id) })),
  ...custom.value
])
export const history = ref<{ model: typeof initial; gates: number[]; rule: Rule | undefined; custom: UserBlock[] }[]>(
  []
)
let applying = false
watch(
  [gates, copyRule],
  () => {
    if (applying) return
    revision.value++
    rewind()
  },
  { deep: true, flush: 'sync' }
)
export const progress = ref(0)
export const selectedStep = ref(0)
export const waiting = ref(false)
export const trail = ref<string[]>([])
export const operations = [
  'entries',
  'create',
  'read',
  'update',
  'delete',
  'list',
  'inspect',
  'events',
  'runtimes',
  'watchers',
  'document',
  'render',
  'propose',
  'copy',
  'register',
  'edit',
  'undo',
  'simulate',
  'step',
  'confirm',
  'reset',
  'package',
  'activate'
] as const
export type Operation = (typeof operations)[number]
export const interfaces = ['Studio', 'Extension', 'CLI', 'MCP'] as const
export const actionName = (face: string, op: Operation) =>
  face === 'MCP'
    ? 'ecs_' + op
    : face === 'CLI'
      ? 'minimap ecs ' + op
      : face === 'Extension'
        ? 'api.ecs.' + op
        : 'ecs.' + op
const inputSchema = v.strictObject({
  block: v.optional(blockSchema),
  idea: v.optional(v.string()),
  event: v.optional(v.picklist(events)),
  watcher: v.optional(v.string()),
  runtime: v.optional(v.string()),
  ids: v.optional(v.array(v.number())),
  revision: v.optional(v.number()),
  gate: v.optional(v.number()),
  gap: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)))
})
export const journey = computed(() =>
  model.value.ids.map((id) => ({
    ...blocks.value.find((item) => item.id === id)!,
    gate: gates.value.includes(id) || id === 40
  }))
)
export const documentation = computed(() => ({
  objectTypes: blocks.value.filter((item) => item.id >= 1000 || model.value.ids.includes(item.id)),
  revision: revision.value,
  ...model.value,
  steps: journey.value,
  role: 'simulation',
  annotation: copyRule.value ?? builtin,
  events: [
    model.value.event,
    'workflow.run-started',
    'workflow.task-started',
    ...(journey.value.some((item) => item.gate) ? ['workflow.run-waiting', 'workflow.run-resumed'] : []),
    'workflow.task-ended',
    'workflow.run-ended'
  ]
}))
export const trace = computed(() => [
  model.value.event,
  'workflow.run-started',
  ...journey.value.flatMap((s) => [
    ...(s.gate ? ['workflow.run-waiting · ' + s.system] : []),
    'workflow.task-started · ' + s.system,
    'workflow.task-ended · ' + s.system
  ]),
  'workflow.run-ended'
])
function rewind() {
  progress.value = 0
  waiting.value = false
  trail.value = []
}
export function invoke(op: Operation, input: unknown = {}, allowed = true): unknown {
  if (!allowed) return { reason: 'access-pending' }
  if (['entries', 'create', 'read', 'update', 'delete'].includes(op)) return recordAction(op, input, blocks.value)
  const parsed = v.safeParse(inputSchema, input)
  if (!parsed.success) return { reason: 'invalid-input' }
  const data = parsed.output
  if (data.revision !== undefined && data.revision !== revision.value) return { reason: 'conflict' }
  switch (op) {
    case 'list':
      return blocks.value
    case 'inspect':
      return { ...documentation.value, trace: trail.value }
    case 'events':
      return events
    case 'runtimes':
      return inventory.local.sites.filter((s) => s.kind === 'runtime')
    case 'watchers':
      return inventory.local.sites.filter((s) => s.kind !== 'runtime')
    case 'document':
      return documentation.value
    case 'render':
      return {
        nodes: [model.value.watcher, model.value.event, model.value.runtime, ...journey.value.map((i) => i.system)]
      }
    case 'package':
      return { schema: 1, definition: documentation.value, permissions: [] }
    case 'activate':
      return { reason: 'preview-only' }
    case 'propose':
      return suggest(data.idea ?? model.value.idea)
    case 'reset':
      rewind()
      return { status: 'reset' }
    case 'simulate':
    case 'step':
    case 'confirm': {
      if (op === 'simulate') rewind()
      if (op === 'confirm') {
        if (!waiting.value) return { reason: 'not-waiting' }
        waiting.value = false
        trail.value.push('workflow.run-resumed')
      }
      do {
        if (waiting.value || progress.value >= trace.value.length) break
        const signal = trace.value[progress.value++]!
        trail.value.push(signal)
        waiting.value = signal.startsWith('workflow.run-waiting')
      } while (op === 'simulate')
      return { waiting: waiting.value, events: trail.value }
    }
    case 'undo': {
      const prior = history.value.at(-1)
      if (!prior) return { reason: 'no-history' }
      if (
        records.value.some(
          (entry) =>
            !prior.custom.some((b) => b.entity === entry.entity) &&
            !allTickets.some((t) => parts(t.id).entity === entry.entity)
        )
      )
        return { reason: 'in-use' }
      history.value.pop()
      applying = true
      custom.value = prior.custom
      model.value = prior.model
      gates.value = prior.gates
      copyRule.value = prior.rule
      break
    }
    case 'edit':
    case 'register':
    case 'copy': {
      if (data.revision === undefined) return { reason: 'revision-required' }
      if (
        data.ids &&
        (!data.ids.length ||
          new Set(data.ids).size !== data.ids.length ||
          data.ids.some((id) => !blocks.value.some((t) => t.id === id)))
      )
        return { reason: 'invalid-reference' }
      if (data.gate !== undefined && !blocks.value.some((t) => t.id === data.gate))
        return { reason: 'invalid-reference' }
      if (op === 'register' && !data.block) return { reason: 'invalid-input' }
      if (data.block && (op !== 'register' || blocks.value.some((item) => item.system === data.block?.system)))
        return { reason: 'invalid-block' }
      for (const kind of ['runtime', 'watcher'] as const) {
        const path = data[kind]
        if (path && !inventory.local.sites.some((s) => s.file === path && s.kind === kind))
          return { reason: 'invalid-reference' }
      }
      const next = op === 'copy' && data.idea ? suggest(data.idea) : { ...model.value }
      if (data.ids) next.ids = [...data.ids]
      if (data.event) next.event = data.event
      if (data.watcher) next.watcher = data.watcher
      if (data.runtime) next.runtime = data.runtime
      if (data.idea) next.idea = data.idea
      history.value.push({
        custom: custom.value,
        model: model.value,
        gates: [...gates.value],
        rule: copyRule.value ? { ...copyRule.value } : undefined
      })
      applying = true
      if (data.block) {
        const id = 1000 + custom.value.length
        custom.value = [...custom.value, { id, ...data.block }]
        next.ids = [...next.ids, id]
      }
      model.value = next
      if (data.gate !== undefined) {
        const id = data.gate
        gates.value = gates.value.includes(id) ? gates.value.filter((n) => n !== id) : [...gates.value, id]
      }
      if (data.gap !== undefined) copyRule.value = { ...(copyRule.value ?? builtin), gap: data.gap }
      break
    }
  }
  applying = false
  revision.value++
  selectedStep.value = Math.min(selectedStep.value, model.value.ids.length - 1)
  rewind()
  return { revision: revision.value, definition: model.value }
}
export const preview = computed(() => probes.map((input) => evaluate(input, copyRule.value)))
