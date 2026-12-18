import { computed, ref, shallowRef } from 'vue'

export const windowSteps = ['settings', 'environment'] as const
export const projectSteps = ['view', 'shells', 'sessions', 'workspace', 'files'] as const
type Step = (typeof windowSteps)[number] | (typeof projectSteps)[number] | 'recent'
type State = 'waiting' | 'running' | 'done' | 'limited' | 'failed'
export interface LoadRow {
  id: Step
  state: State
  started?: number
  finished?: number
}

// Der jeweils nächste Schritt beginnt erst nach dem Abschluss seines Vorgängers.
// Die Messwerte bleiben nach dem Ausblenden für die Diagnose im Fenster erhalten.
export function loadPlan(keys: readonly Step[]) {
  const rows = shallowRef<LoadRow[]>(keys.map((id) => ({ id, state: 'waiting' })))
  const hidden = ref(false)
  const current = computed(() => rows.value.find((row) => row.state === 'running' || row.state === 'failed'))
  function update(id: Step, change: Partial<LoadRow>) {
    rows.value = rows.value.map((row) => (row.id === id ? { ...row, ...change } : row))
  }
  function begin(id: Step) {
    update(id, { state: 'running', started: performance.now() })
  }
  function end(id: Step, state: 'done' | 'limited' | 'failed' = 'done') {
    const started = rows.value.find((row) => row.id === id)?.started
    const finished = performance.now()
    update(id, { state, finished })
    if (started !== undefined)
      performance.measure('minimap.start.' + id, { start: started, end: finished, detail: { state } })
  }
  return { rows, hidden, current, begin, end }
}
