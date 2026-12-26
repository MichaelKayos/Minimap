import * as v from 'valibot'
import type { Disposable } from '../../ports/disposable'
import type { NativeStart, ProviderAnswer } from '../../../shared/sessions/native-provider'
import type { NativeReason } from '../../../shared/sessions/native-values'
import { identifier } from '../../../shared/sessions/native-values'
import { asObject } from '../../../shared/util/as-object'
import { codexInputs } from './context'
import { codexSteerText } from '../../../shared/prompts/encode/codex'
import { createToolStream } from './tool-stream'
import { approvals, isAsked } from './approvals'
import { codexQuestions } from './questions'
import { classify, type Message, type Rpc } from './rpc'
import type { MailToolHandler } from '../../ports/native-agent-provider'
import { mailRequests } from './mail-tools'
import { codexTurnPolicy } from '../../../shared/cli-calls/codex'
import { reasoningStream } from './reasoning'

const tokens = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const reading = v.object({
  last: v.object({ totalTokens: tokens }),
  modelContextWindow: v.pipe(v.number(), v.safeInteger(), v.minValue(1))
})
const compaction = v.object({ type: v.literal('contextCompaction') })

export function createTurn(
  input: NativeStart,
  rpc: Rpc,
  threadId: string,
  known: Map<string, string>,
  approvalEnabled: boolean,
  emit: (body: object) => void,
  finish: () => void,
  mail?: MailToolHandler
) {
  let turnId: string | undefined
  let writer: Disposable | undefined
  let failure: NativeReason | undefined
  const queued: Message[] = []
  const decisions = approvals(input, rpc, emit)
  const questions = codexQuestions(rpc, emit)
  const handleMail = mailRequests(input, rpc, mail)
  const tools = createToolStream((tool) => emit({ kind: 'tool', tool }))
  const reasoning = reasoningStream(emit)
  function completed(turn: Record<string, unknown>) {
    if (turn['error']) failure = classify(turn['error'])
    const status = turn['status']
    tools.end(status === 'interrupted')
    if (failure) emit({ kind: 'failed', reason: failure, reusable: true })
    else if (status === 'interrupted') emit({ kind: 'interrupted' })
    else if (status === 'completed' && !decisions.waiting() && !questions.waiting()) emit({ kind: 'completed' })
    else if (status === 'failed') emit({ kind: 'failed', reason: 'failed', reusable: true })
    else {
      rpc.close()
      return
    }
    turnId = undefined
    writer?.dispose()
    finish()
  }
  function processMessage(message: Message) {
    const { method, params, id } = message
    if (id !== undefined) {
      if (!turnId || !isAsked(message, { threadId, turnId })) rpc.reject(id)
      else if (method === 'item/tool/call') void handleMail(id, params)
      else if (!questions.request(message)) decisions.request(message)
      return
    }
    if (method === 'serverRequest/resolved') {
      questions.resolve(params['requestId'])
      decisions.resolve(params['requestId'])
      return
    }
    const turn = asObject(params['turn'])
    if (method === 'turn/completed') {
      if (turn['id'] === turnId) completed(turn)
      return
    }
    if (params['turnId'] !== turnId) return
    observe(method, params)
  }
  /** Vom Anbieter gemeldet, nie von Minimap verlangt; danach ist die Belegung unbekannt (Ticket 71). */
  function compacted() {
    emit({ kind: 'compacted', outcome: 'completed' })
    emit({ kind: 'context-usage', usage: null })
  }
  function observe(method: string, params: Record<string, unknown>) {
    switch (method) {
      case 'thread/tokenUsage/updated': {
        const parsed = v.safeParse(reading, params['tokenUsage'])
        if (parsed.success) {
          const { last, modelContextWindow } = parsed.output
          emit({
            kind: 'context-usage',
            usage: { used: last.totalTokens, limit: modelContextWindow, origin: 'reported', measuredAt: Date.now() }
          })
        }
        break
      }
      case 'thread/compacted':
        compacted()
        break
      case 'item/agentMessage/delta':
        emit({ kind: 'text-delta', text: params['delta'] })
        break
      case 'item/started':
        reasoning.started(params['item'])
        decisions.proposal(params['item'])
        tools.start(params['item'])
        break
      case 'item/commandExecution/outputDelta':
        tools.delta(params)
        break
      case 'error':
        failure = classify(params['error'])
        break
      case 'item/completed':
        if (v.is(compaction, params['item'])) compacted()
        reasoning.completed(params['item'])
        tools.complete(params['item'])
        break
      case 'item/reasoning/summaryTextDelta':
        reasoning.delta(params)
        break
      case 'item/reasoning/summaryPartAdded':
        reasoning.part()
        break
      case 'turn/started':
      case 'turn/diff/updated':
      case 'item/reasoning/textDelta':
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
    return true
  }
  async function start() {
    const { model, effort, cwd } = input.config
    const context = await codexInputs(input, rpc, known)
    if ('reason' in context) return context
    // Vor der ersten möglichen Schreibwirkung. Bei Kanalverlust oder unklarer
    // Annahme entfernt ausschließlich das belegte Prozessende den Eintrag.
    if (input.config.profile !== 'read-only') {
      writer = await rpc.markWriter(cwd, threadId)
      if (!writer) return { reason: 'busy' } as const
    }
    const response = await rpc.call('turn/start', {
      threadId,
      model,
      cwd,
      ...(effort ? { effort } : {}),
      ...codexTurnPolicy(input.config, approvalEnabled),
      input: context.value
    })
    if ('reason' in response) {
      if (response.reason !== 'connection-lost' && response.reason !== 'timeout') writer?.dispose()
      return response
    }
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
  let steering = false
  async function steer(raw: string) {
    if (!turnId || steering || decisions.waiting() || questions.waiting()) return { reason: 'busy' } as const
    const guarded = codexSteerText(raw)
    if ('reason' in guarded) return { reason: 'invalid-input' } as const
    const { text } = guarded
    steering = true
    try {
      const result = await rpc.call('turn/steer', { threadId, expectedTurnId: turnId, input: [{ type: 'text', text }] })
      if ('reason' in result) return result
      if (!turnId || asObject(result.value)['turnId'] !== turnId) return { reason: 'unclear' } as const
      emit({ kind: 'steered', text })
      return { value: true } as const
    } finally {
      steering = false
    }
  }
  async function interrupt() {
    if (!turnId) return { reason: 'busy' } as const
    const response = await rpc.call('turn/interrupt', { threadId, turnId })
    return 'reason' in response ? response : ({ value: true } as const)
  }
  const answer = (given: ProviderAnswer) => questions.answer(given) ?? decisions.answer(given)
  return { start, steer, interrupt, receive, runId: input.runId, answer }
}
