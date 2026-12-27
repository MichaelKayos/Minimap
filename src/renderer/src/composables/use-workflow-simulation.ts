import { computed, ref, shallowRef, watch, reactive } from 'vue'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { EngineValues } from '../../../shared/workflows/engine'
import { useMessages } from './use-i18n'
import { libraryTemplates } from '../workflows/library'
import { fieldSources, exampleValue } from '../workflows/forms'
import {
  atBreakpoint,
  beginSimulation,
  simulate,
  revisionTarget,
  type Scenario,
  type SimulationAction,
  type Simulation
} from '../workflows/simulation'

export function useWorkflowSimulation(document: () => WorkflowDefinition, active: () => boolean) {
  const t = useMessages()
  const labels = computed(() => t.value.workflows.canvas.simulation)
  const enabled = ref(false)
  const scenario = ref<Scenario>('success')
  const speed = ref(1)
  const run = shallowRef<Simulation>()
  const playing = ref(false)
  const points = reactive(new Set<string>())
  const examples = reactive(new Map<string, string>())
  const error = ref<'invalid' | 'missing'>()
  const sample = computed(() => scenario.value === 'parallel' && !document().nodes.some((n) => n.kind === 'parallel'))
  const doc = computed(() => (sample.value ? libraryTemplates(t.value.workflows.library)[2]! : document()))
  const variables = computed(() => fieldSources(doc.value, doc.value.id))
  const state = computed(() => run.value?.state)
  const stopped = computed(() => !!run.value && atBreakpoint(run.value, points))
  const revision = computed(() => run.value && revisionTarget(run.value))
  const ready = computed(() => !run.value?.incident && state.value?.status === 'running')
  const paused = computed(() => !run.value?.incident && state.value?.status === 'paused')

  function name(id: string) {
    const node = doc.value.nodes.find((n) => n.id === id)
    return node?.name || (node ? t.value.workflows.canvas.kinds[node.kind] : id)
  }
  const statuses = computed(() => {
    const result: Record<string, string> = {}
    if (!run.value) return result
    for (const id of run.value.state.completed) result[id] = labels.value.states.completed
    for (const pending of run.value.state.pending) result[pending.nodeId] = labels.value.states[pending.status]
    for (const id of run.value.compensated) result[id] = labels.value.compensated
    return result
  })
  function reset() {
    playing.value = false
    run.value = undefined
    error.value = undefined
    const values: EngineValues = {}
    for (const field of variables.value) {
      const raw = examples.get(field.key)
      if (!raw) continue
      const value = exampleValue(field.type, raw)
      if (value === undefined) {
        error.value = 'missing'
        return
      }
      values[field.key] = value
    }
    const result = beginSimulation(doc.value, scenario.value, values)
    if ('reason' in result) error.value = 'invalid'
    else run.value = result
  }
  function action(kind: SimulationAction) {
    if (!run.value) return
    const next = simulate(run.value, kind)
    if (run.value === next) playing.value = false
    run.value = next
    if (!ready.value || stopped.value) playing.value = false
  }
  function play() {
    if (paused.value) action('resume')
    playing.value = ready.value && !stopped.value
  }
  function pause() {
    playing.value = false
    if (ready.value) action('pause')
  }
  function step() {
    playing.value = false
    if (paused.value) action('resume')
    action('step')
  }
  function breakpoint(id: string) {
    if (points.has(id)) points.delete(id)
    else points.add(id)
    if (stopped.value) playing.value = false
  }
  watch([playing, speed, run, active], ([automatic, rate, current, visible], _, cleanup) => {
    if (!automatic || !visible || !current) return
    const timer = setTimeout(() => action('step'), 1000 / rate)
    cleanup(() => clearTimeout(timer))
  })
  watch([enabled, scenario, document], () => {
    if (enabled.value) reset()
    else {
      run.value = undefined
      playing.value = false
    }
  })
  return {
    enabled,
    scenario,
    speed,
    playing,
    run,
    points,
    examples,
    error,
    sample,
    doc,
    variables,
    state,
    stopped,
    revision,
    ready,
    paused,
    name,
    statuses,
    action,
    reset,
    play,
    pause,
    step,
    breakpoint
  }
}
