import { advanceWorkflow, startWorkflow, type EngineState, type EngineValues } from '../workflows/engine'
import type { WorkflowDefinition } from '../workflows/model'

interface TestSignal {
  at: number
  name: string
  node: string
  data: EngineValues
  confirm?: boolean
}

type Entry = {
  id: number
  node: string
  at: number
  kind: 'start' | 'step' | 'waiting' | 'answer' | 'completed' | 'aborted'
  name: string
  data: EngineValues
}

type State = 'ready' | 'paused' | 'waiting' | 'completed' | 'aborted'
interface Question {
  key: string
  signal: TestSignal
  invocationId: number
}

// Die Engine liefert nur Beschreibungen. Diese Vorschau besitzt keinen Executor,
// keine echte Uhr und keinen Zugang zum produktiven Ereignisstrom.
export function simulateWorkflow(definition: WorkflowDefinition, inputs: readonly TestSignal[]) {
  const model = structuredClone(definition)
  const signals = structuredClone([...inputs]).sort((a, b) => a.at - b.at)
  const trace: Entry[] = []
  let state: EngineState | undefined
  let status: State = 'ready'
  let waiting: Question | undefined
  let cursor = 0
  let epoch = 0
  let now = 0

  function append(kind: Entry['kind'], node: string, name = '', data: EngineValues = {}) {
    trace.push({ id: trace.length, at: now, node, kind, name, data })
  }
  function abort(reason: string, node = '') {
    status = 'aborted'
    waiting = undefined
    append('aborted', node, reason)
  }
  function accept(result: ReturnType<typeof startWorkflow>, node: string) {
    if ('reason' in result) return abort(result.reason, node)
    state = result.state
    if (state.status === 'completed') {
      status = 'completed'
      append('completed', node, '', state.values)
    } else if (state.status === 'blocked' || state.steps >= 256) abort('limit', node)
  }

  function restart() {
    epoch++
    trace.length = 0
    now = cursor = 0
    status = 'ready'
    waiting = state = undefined
    append('start', model.id, model.version)
    accept(startWorkflow(model, 'preview', {}, { maxSteps: 256 }), model.id)
  }

  function complete(signal: TestSignal, invocationId: number) {
    if (!state) return
    accept(
      advanceWorkflow(model, state, {
        kind: 'complete',
        runId: state.runId,
        revision: state.revision,
        invocationId,
        outputs: signal.data
      }),
      signal.node
    )
  }

  function step() {
    if (!state || status !== 'ready') return
    if (cursor >= 128) return abort('limit')
    const signal = signals[cursor++]
    if (!signal) return abort('input', state.pending[0]?.nodeId)
    if (!Number.isSafeInteger(signal.at) || signal.at < now || signal.at > 60000) return abort('time', signal.node)
    const pending = state.pending.find((p) => p.nodeId === signal.node && p.status === 'running')
    if (!pending) return abort('unexpected', signal.node)
    now = signal.at
    append('step', signal.node, signal.name, signal.data)
    if (!signal.confirm) return complete(signal, pending.invocationId)
    waiting = { key: String(epoch) + '/' + String(cursor), signal, invocationId: pending.invocationId }
    status = 'waiting'
    append('waiting', signal.node, 'approval')
  }

  function answer(key: string, allowed: boolean) {
    if (status !== 'waiting' || waiting?.key !== key) return
    const { signal, invocationId } = waiting
    waiting = undefined
    append('answer', signal.node, 'approval', { allowed })
    if (!allowed) return abort('denied', signal.node)
    status = 'ready'
    complete(signal, invocationId)
  }

  restart()
  return {
    step,
    restart,
    answer,
    read: () => ({ status, trace: structuredClone(trace), question: waiting?.key }),
    pause() {
      if (status === 'ready') status = 'paused'
    },
    resume() {
      if (status === 'paused') status = 'ready'
    },
    cancel() {
      if (status !== 'aborted' && status !== 'completed') abort('cancelled', waiting?.signal.node)
    },
    run() {
      while (status === 'ready') step()
    }
  }
}
