import { messages } from '../../shared/i18n/current'
import { MAX_PROMPT } from '../../shared/contract/values'
import { remainingSteps, validSteps } from '../../shared/sessions/native-plan'
import type { NativeEntry } from './native-store'
import { followsAlone, type NativeInterrupt, type NativeSteer } from '../../shared/sessions/native-provider'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { NativeReason } from '../../shared/sessions/native-values'
import type { NativeDraft } from '../../shared/contract/native'

type Conversation = NativeEntry['conversation']
/** Ein Auftrag; `frame` geht dahinter an den Anbieter und steht nicht im Verlauf (remote-control/43). */
export type FramedDraft = NativeDraft & { frame?: string | undefined }

export async function steerTurn(
  provider: NativeAgentProvider,
  state: Conversation['snapshot'],
  input: NativeSteer,
  connected: boolean
): Promise<NativeReply<true>> {
  if (state.phase !== 'active' || state.runId !== input.runId) return { reason: 'wrong-run' }
  if (!connected || state.control || state.pending.length) return { reason: 'busy' }
  return provider.steer?.(input) ?? { reason: 'unsupported' }
}
/** Unterbricht den laufenden Auftrag; eine Ablehnung hebt die Markierung wieder auf, ein Verlust beendet. */
export async function interruptRun(
  provider: NativeAgentProvider,
  current: () => Conversation['snapshot'],
  refresh: (state: Conversation['snapshot']) => void,
  lost: () => void,
  input: NativeInterrupt
): Promise<NativeReply<true>> {
  const state = current()
  if (state.phase !== 'active' || input.runId !== state.runId) return { reason: 'wrong-run' }
  if (state.control) return { reason: 'busy' }
  refresh({ ...state, control: 'interrupting' })
  const result = await provider.interrupt(input)
  const latest = current()
  if ('reason' in result && latest.phase === 'active' && latest.runId === state.runId) {
    if (result.reason === 'connection-lost') lost()
    else refresh({ ...latest, control: undefined })
  }
  return result
}
export function recordPrompt(history: Conversation['history'], draft: FramedDraft) {
  const { commandId, prompt, references, frame } = draft
  const sent = providerPrompt(draft)
  history.push({
    commandId,
    prompt,
    references,
    events: [],
    submittedAt: Date.now(),
    ...(draft.planAction && { promptPrefix: sent.slice(0, sent.length - prompt.length).trimEnd() })
  })
  return frame ? `${sent.trim()}\n\n${frame}` : sent
}
function providerPrompt({ planAction, prompt }: NativeDraft) {
  if (!planAction) return prompt
  const t = messages().nativePlan
  return (planAction === 'draft' ? t.request : t.execute) + '\n\n' + prompt
}

export function acceptsPlan(entry: NativeEntry, draft: NativeDraft) {
  if (!draft.planAction) return true
  const plan = entry.draft?.plan
  if (!plan || draft.commandId !== plan.commandId || draft.after) return false
  if (draft.planAt !== entry.conversation.snapshot.sequence) return false
  if (providerPrompt(draft).length > MAX_PROMPT) return false
  if (draft.planAction === 'draft')
    return plan.phase === 'drafting' && draft.options.profile === 'read-only' && draft.prompt === plan.goal
  return (
    plan.phase === 'implementing' &&
    draft.options.profile === 'approval' &&
    validSteps(plan) &&
    draft.prompt === remainingSteps(plan)
  )
}
/** Ein automatischer Folgeauftrag gehört genau zum beobachteten Abschluss. */
export function checkCommand(entry: NativeEntry, draft: NativeDraft): NativeReply<Conversation> | undefined {
  const { commandId: id, after, options, expectedSequence } = draft
  if (!acceptsPlan(entry, draft)) return { reason: 'invalid-input' }
  if (options.shell && options.profile !== 'approval') return { reason: 'unsupported' }
  const refusal = entry.refusals?.find((item) => item.commandId === id)
  if (refusal) return { reason: refusal.reason }
  const turn = entry.conversation.history.find((item) => item.commandId === id)
  if (turn)
    return turn.events.some((event) => event.kind === 'started') ? { value: entry.conversation } : { reason: 'unclear' }
  // Wiederholungen behalten ihr Ergebnis. Neue Reviewaufträge brauchen weiterhin denselben Stand.
  if (expectedSequence !== undefined && expectedSequence !== entry.conversation.snapshot.sequence)
    return { reason: 'busy' }
  if (!after) return
  if (!followsAlone(options.profile)) return { reason: 'unsupported' }
  const { sequence, lastRun } = entry.conversation.snapshot
  if (sequence !== after.sequence || lastRun?.runId !== after.runId || lastRun.result.kind !== 'completed')
    return { reason: 'wrong-run' }
}

/** Bei einer eindeutigen Ablehnung bleibt nur der Beleg für die Anforderungs-ID zurück. */
export function refusedStart(entry: NativeEntry, reason: NativeReason): { reason: NativeReason } {
  const { history } = entry.conversation
  const turn = history.at(-1)
  if (!turn || turn.events.length || ['unclear', 'timeout', 'connection-lost', 'invalid-result'].includes(reason))
    return { reason: 'unclear' }
  history.pop()
  entry.refusals ??= []
  entry.refusals.push({ commandId: turn.commandId, reason })
  return { reason }
}
