import { recordReceipt, sameCommand, withdrawReceipt, type SubmittedDraft } from './native-command-receipts'
import { messages } from '../../shared/i18n/current'
import { MAX_PROMPT } from '../../shared/contract/values'
import { remainingSteps, validSteps } from '../../shared/sessions/native-plan'
import type { NativeEntry } from './native-store'
import { followsAlone, type NativeInterrupt, type NativeSteer } from '../../shared/sessions/native-provider'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { NativeReason } from '../../shared/sessions/native-values'
import type { NativeDraft } from '../../shared/contract/native'
import type { WokenBy } from '../../shared/sessions/woken-by'

type Conversation = NativeEntry['conversation']
/**
 * Ein Auftrag; `frame` geht dahinter an den Anbieter und steht nicht im Verlauf (remote-control/43). `woken`: Minimap
 * weckt den Chat (233). Bei unlesbaren Arbeitsständen zeigt der laufende Chat an der Nachricht
 * an, dass Quellen und Übergaben fehlten. Alle drei Angaben setzt nur der Hauptprozess.
 */
export type FramedDraft = SubmittedDraft & {
  frame?: string | undefined
  woken?: WokenBy[] | undefined
  contextOmitted?: true
}

/** Genau ein Start je Auftragskennung und Chat darf Anhänge vormerken,
 * auch bevor die erste Runde im Verlauf steht. */
export function commandStartGuard() {
  const preparing = new Set<string>()
  return async function prepareStart(
    commandId: string,
    send: () => Promise<NativeReply<Conversation>>
  ): Promise<NativeReply<Conversation>> {
    if (preparing.has(commandId)) return { reason: 'busy' }
    preparing.add(commandId)
    try {
      return await send()
    } finally {
      preparing.delete(commandId)
    }
  }
}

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
  provider: Pick<NativeAgentProvider, 'interrupt'>,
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
/** Nimmt einen Auftrag nach seiner Kennung zurück: Inzwischen kann schon ein anderer dahinterstehen. */
export function withdrawPrompt(history: Conversation['history'], commandId: string): void {
  const index = history.findLastIndex((turn) => turn.commandId === commandId)
  if (index >= 0) history.splice(index, 1)
}

export function recordPrompt(entry: NativeEntry, draft: FramedDraft) {
  const { history } = entry.conversation
  const submittedAt = Date.now()
  recordReceipt(entry, draft, submittedAt)
  const { commandId, prompt, references, frame, woken } = draft
  const sent = providerPrompt(draft)
  history.push({
    commandId,
    prompt,
    references,
    events: [],
    submittedAt,
    ...(woken && { woken }),
    ...(draft.contextOmitted && { contextOmitted: draft.contextOmitted }),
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
export function checkCommand(entry: NativeEntry, draft: SubmittedDraft): NativeReply<Conversation> | undefined {
  const { commandId: id, after, options, expectedSequence } = draft
  if (!acceptsPlan(entry, draft)) return { reason: 'invalid-input' }
  if (options.shell && options.profile !== 'approval') return { reason: 'unsupported' }
  const refusal = entry.refusals?.find((item) => item.commandId === id)
  if (refusal) return { reason: refusal.reason }
  const turn = entry.conversation.history.find((item) => item.commandId === id)
  // Nur derselbe Auftrag darf die alte Bestätigung erhalten, auch nach einem Fensterwechsel.
  if (turn && !sameCommand(entry, turn, draft)) return { reason: 'wrong-request' }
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

export function uncertainStart(reason: NativeReason) {
  return ['unclear', 'timeout', 'connection-lost', 'invalid-result'].includes(reason)
}

/** Bei einer eindeutigen Ablehnung bleibt nur der Beleg für die Anforderungs-ID zurück. */
export function refusedStart(entry: NativeEntry, commandId: string, reason: NativeReason): { reason: NativeReason } {
  const { history } = entry.conversation
  const turn = history.find((item) => item.commandId === commandId)
  if (!turn || turn.events.length || uncertainStart(reason)) return { reason: 'unclear' }
  withdrawPrompt(history, commandId)
  withdrawReceipt(entry, commandId)
  entry.refusals ??= []
  entry.refusals.push({ commandId, reason })
  return { reason }
}
