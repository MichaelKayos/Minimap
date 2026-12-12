import * as v from 'valibot'
import type { NativeStart } from '../../../shared/sessions/native-provider'
import type { NativeReason } from '../../../shared/sessions/native-values'
import { identifier } from '../../../shared/sessions/native-values'
import { asObject } from '../../../shared/util/as-object'
import { toolEvents } from './tool-event'
import { approvals } from './approvals'
import { classify, type Message, type Rpc } from './rpc'

function policy(approval: boolean) {
  return {
    approvalPolicy: approval ? 'on-request' : 'never',
    sandboxPolicy: { type: 'readOnly', networkAccess: false }
  }
}

export function createTurn(
  input: NativeStart,
  rpc: Rpc,
  threadId: string,
  emit: (body: object) => void,
  finish: () => void
) {
  let turnId: string | undefined
  let failure: NativeReason | undefined
  const queued: Message[] = []
  const decisions = approvals(input, rpc, emit)
  function completed(turn: Record<string, unknown>) {
    if (turn['error']) failure = classify(turn['error'])
    const status = turn['status']
    if (failure) emit({ kind: 'failed', reason: failure, reusable: true })
    else if (status === 'interrupted') emit({ kind: 'interrupted' })
    else if (status === 'completed' && !decisions.waiting()) emit({ kind: 'completed' })
    else if (status === 'failed') emit({ kind: 'failed', reason: 'failed', reusable: true })
    else {
      rpc.close()
      return
    }
    finish()
  }
  function processMessage(message: Message) {
    const { method, params, id } = message
    if (method === 'serverRequest/resolved') {
      decisions.resolve(params['requestId'])
      return
    }
    const turn = asObject(params['turn'])
    if (method === 'turn/completed') {
      if (turn['id'] === turnId) completed(turn)
      return
    }
    if (params['turnId'] !== turnId) return
    if (id !== undefined) {
      decisions.request(message)
      return
    }
    observe(method, params)
  }
  function observe(method: string, params: Record<string, unknown>) {
    switch (method) {
      case 'item/agentMessage/delta':
        emit({ kind: 'text-delta', text: params['delta'] })
        break
      case 'item/started':
        decisions.proposal(params['item'])
        for (const tool of toolEvents(params['item']))
          if (tool.action === 'file')
            emit({ kind: 'tool', tool: { ...tool, status: 'running', provenance: 'proposal' } })
        break
      case 'error':
        failure = classify(params['error'])
        break
      case 'item/completed':
        for (const tool of toolEvents(params['item'])) emit({ kind: 'tool', tool })
        break
      default:
        emit({ kind: 'unknown-message', interactive: false })
    }
  }
  function receive(message: Message) {
    if (message.params['threadId'] !== threadId) return
    if (turnId) processMessage(message)
    else if (queued.length < 1000) queued.push(message)
    else rpc.close()
  }
  async function start() {
    const { model, profile, effort, cwd } = input.config
    const response = await rpc.call('turn/start', {
      threadId,
      model,
      cwd,
      ...(effort ? { effort } : {}),
      ...policy(profile === 'approval'),
      input: [
        ...input.references.flatMap((reference) =>
          reference.kind === 'quote' || reference.kind === 'review-line'
            ? [{ type: 'text', text: JSON.stringify(reference) + '\n' }]
            : []
        ),
        { type: 'text', text: input.prompt }
      ]
    })
    if ('reason' in response) return response
    const turn = v.safeParse(v.object({ turn: v.object({ id: identifier }) }), response.value)
    if (!turn.success) {
      rpc.close()
      return { reason: 'unclear' } as const
    }
    turnId = turn.output.turn.id
    emit({ kind: 'started', config: { ...input.config, effort: null } })
    for (const message of queued.splice(0)) processMessage(message)
    return { value: true } as const
  }
  async function interrupt() {
    if (!turnId) return { reason: 'busy' } as const
    const response = await rpc.call('turn/interrupt', { threadId, turnId })
    return 'reason' in response ? response : ({ value: true } as const)
  }
  return { start, interrupt, receive, runId: input.runId, answer: decisions.answer }
}
