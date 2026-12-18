import { externalRequest, type ExternalRequest } from '../../../shared/workflows/external'
import { taskEffect } from '../../../shared/workflows/effects'
import type { WorkflowHttp } from '../../ports/workflow-http'
import type { WorkflowExecution, WorkflowExecutor, WorkflowOutcome } from '../executor'
import { sensitive } from '../runs/storage'

const reject = { kind: 'reject' } as const
const uncertain = { kind: 'unknown' } as const

function valid(input: WorkflowExecution, request: ExternalRequest) {
  const { run, node, command, secrets } = input
  const effect = taskEffect(run.definition, node)
  if ('reason' in effect || effect.right !== 'http' || effect.target !== request.target) return false
  if (command.nodeId !== node.id || command.runId !== run.runId) return false
  if (request.method !== 'GET' && effect.level !== 'full') return false
  if (secrets.size !== effect.secretRefs.length || !effect.secretRefs.every((name) => !!secrets.get(name))) return false
  const privateValues = Array.from(secrets.values())
  return !sensitive(request, (text) => privateValues.some((value) => text.includes(value)))
}

function confirmedSource(input: WorkflowExecution, request: ExternalRequest) {
  const id = request.compensates
  if (!id) return true
  const origin = input.run.definition.nodes.find((n) => n.id === id)
  return (
    origin?.kind === 'service' && id !== input.node.id && input.run.checkpoints.at(-1)?.state.completed.includes(id)
  )
}

async function send(port: WorkflowHttp, input: WorkflowExecution, request: ExternalRequest): Promise<WorkflowOutcome> {
  if (!input.stillAllowed || input.signal?.aborted || !(await input.stillAllowed())) return reject
  const stop = new AbortController()
  const signal = input.signal ? AbortSignal.any([input.signal, stop.signal]) : stop.signal
  const expiry = setTimeout(() => stop.abort(), request.timeoutMs)
  const deadline = new Promise<WorkflowOutcome>((resolve) => {
    signal.addEventListener('abort', () => resolve(uncertain), { once: true })
  })
  const token = input.secrets.values().next().value
  try {
    const response = port.send(request, token, signal, input.stillAllowed).then((result) => {
      if ('reason' in result) return result.reason === 'denied' ? reject : uncertain
      const status = result.status
      const success = request.mode === 'pull' ? status === 201 : [200, 201, 204].includes(status)
      return success ? { kind: 'complete' as const, outputs: { status } } : uncertain
    })
    return await Promise.race([response, deadline])
  } catch {
    return uncertain
  } finally {
    clearTimeout(expiry)
  }
}

/** Eine Anfrage pro bestätigtem Auftrag. Bei unklarem Ausgang hält der Monitor bis zum Abgleich. */
export function createExternalExecutor(port: WorkflowHttp, hash: (text: string) => string): WorkflowExecutor {
  return {
    available(node) {
      const rule = node.settings?.['completion']
      return (
        !!externalRequest(node) &&
        (rule === 'result' || (Array.isArray(rule) && rule.length === 1 && rule[0] === 'result'))
      )
    },
    async execute(input) {
      const request = externalRequest(input.node)
      if (!request || !valid(input, request) || !confirmedSource(input, request)) return { value: reject }
      const questionId = 'confirm-external:' + hash(JSON.stringify([input.run.runId, input.node.id, request]))
      if (input.command.kind === 'execute') return { value: { kind: 'ask', questionId } }
      if (input.command.answer !== 'confirm' || input.questionId !== questionId) return { value: reject }
      return { value: await send(port, input, request) }
    }
  }
}
