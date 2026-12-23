import * as v from 'valibot'
import type { ManagedInbox } from './managed'
import type { InboxDispatch } from './dispatch'
import { turnEventSchema, type TurnDecision, type TurnEvent, type TurnInput } from '../../shared/agent-provider'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import type { DeliveryReason, DeliveryStatus } from '../../shared/agent-inbox/delivery'
import { efforts } from '../../shared/new-session'
import { messages } from '../../shared/i18n/current'
import { turnPrompt, type turnDeadline } from './delivery-policy'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import type { DeliveryJournal, DeliveryRecord } from './delivery-journal'
import type { AgentProvider, AgentTurns } from '../ports/agent-provider'

export type TurnOutcome = { decision: TurnDecision } | { reason: DeliveryReason }

async function collectTurn(
  turns: AgentTurns,
  input: TurnInput,
  signal: AbortSignal,
  onText: (chunk: string) => void,
  onSessionBound?: (sessionId: SessionId) => void
): Promise<TurnOutcome> {
  try {
    let permissionRequired = false
    for await (const candidate of turns.startTurn(input, signal)) {
      const decoded = v.safeParse(turnEventSchema, candidate)
      if (!decoded.success) return { reason: 'invalid-result' }
      const event = decoded.output
      if (event.kind === 'text-delta' && !signal.aborted) onText(event.text)
      if (event.kind === 'permission-required') permissionRequired = true
      if (event.kind === 'session-bound' && input.session.kind === 'new') {
        onSessionBound?.(event.sessionId)
        continue
      }
      const ended = terminalOutcome(event, input.session.id, permissionRequired)
      if (ended) return ended
    }
  } catch {
    // Der Prozess könnte bereits begonnen haben. Denselben Auftrag nicht von selbst wiederholen.
  }
  return { reason: 'unclear' }
}

function terminalOutcome(event: TurnEvent, id: SessionId, permissionRequired: boolean): TurnOutcome | undefined {
  if (event.kind === 'session-bound' && event.sessionId !== id) return { reason: 'unclear' }
  if (event.kind === 'result') {
    return permissionRequired ? { reason: 'permission-required' } : { decision: event.decision }
  }
  if (event.kind === 'failure') return { reason: event.reason }
  return undefined
}

async function collectWithRebuild(
  turns: AgentTurns,
  input: TurnInput,
  signal: AbortSignal,
  onText: (chunk: string) => void,
  rebuild: () => Promise<TurnInput | undefined>,
  onSessionBound?: (sessionId: SessionId) => void
): Promise<TurnOutcome> {
  const outcome = await collectTurn(turns, input, signal, onText, onSessionBound)
  if (input.session.kind !== 'resume' || !('reason' in outcome) || outcome.reason !== 'session-not-found')
    return outcome
  const next = await rebuild()
  return next && !signal.aborted ? collectTurn(turns, next, signal, onText, onSessionBound) : outcome
}

export async function runInboxTurn(
  runtime: DeliveryRuntime,
  turns: AgentTurns,
  input: TurnInput,
  turn: ActiveTurn,
  callbacks: { live(): boolean; rebuild(): Promise<TurnInput | undefined>; changed(): void }
): Promise<TurnOutcome> {
  const {
    row,
    profile,
    controller: { signal }
  } = turn
  const bindSession = (sessionId: SessionId) => {
    turn.boundSessionId = sessionId
  }
  if (!row.managed)
    return collectWithRebuild(
      turns,
      input,
      signal,
      (chunk) => {
        turn.prefix = (turn.prefix + chunk).slice(0, 65536)
        callbacks.changed()
      },
      callbacks.rebuild,
      bindSession
    )
  if (!runtime.managed) return { reason: 'permission-required' }
  return runtime.managed.execute({ input, row, profile, signal, live: callbacks.live }, (candidate) =>
    collectTurn(turns, candidate, signal, () => undefined, bindSession)
  )
}

export async function withinTurnDeadline<T>(remaining: number, expire: () => void, run: () => Promise<T>): Promise<T> {
  const timer = setTimeout(expire, Math.max(0, remaining))
  timer.unref()
  try {
    return await run()
  } finally {
    clearTimeout(timer)
  }
}

export function prepareTurnInput(
  cwd: AbsolutePath,
  row: DeliveryRecord & { sessionId: SessionId; runId: string },
  profile: AgentProfile,
  source: { thread: InboxSnapshot['threads'][number]; message: InboxMessage },
  {
    kind,
    deadline,
    template,
    text
  }: {
    kind: TurnInput['session']['kind']
    deadline: number
    template?: string | undefined
    text?: PromptTextOf | undefined
  }
): TurnInput {
  return {
    cwd,
    threadId: row.threadId,
    agentId: row.recipient,
    deliveryId: row.id,
    runId: row.runId,
    session: { kind, id: row.sessionId },
    deadline,
    prompt: turnPrompt(profile, source.thread, source.message, row.history, template, text),
    capabilityProfile: profile.capabilityProfile,
    model: profile.model === 'default' ? undefined : profile.model,
    effort: efforts.find((effort) => effort === profile.effort)
  }
}

export type InboxAnswer = {
  id: string
  createdAt: string
  sessionId?: SessionId | undefined
  message: InboxMessage
  profile: AgentProfile
  decision: Exclude<TurnDecision, { kind: 'no_reply' }>
}

type DeliveryTurnProvider = Pick<AgentProvider, 'turns' | 'authStatus'>

export interface DeliveryRuntime {
  managed?: ManagedInbox
  dispatch?: InboxDispatch
  provider: DeliveryTurnProvider
  /** Optionale Multi-Provider-Auflösung je Profil-Anbieter; ohne sie gilt `provider`. */
  providerFor?(provider: AgentProfile['provider']): DeliveryTurnProvider | undefined
  writeAnswer?(
    root: AbsolutePath,
    answer: InboxAnswer,
    live: () => Promise<boolean>
  ): Promise<{ ok: true } | { reason: 'failed' | 'unauthorized' }>
  sourceMatches?(
    root: AbsolutePath,
    row: Pick<DeliveryRecord, 'threadId' | 'messageId' | 'fingerprint' | 'checkout'>
  ): Promise<boolean>
  sessionBusy?(id: SessionId): Promise<boolean>
  templateOf?(root: AbsolutePath, id: string): Promise<string | undefined>
  /** Rahmen und Abschnitte des Prompts in der Sprache der App (cli-aufrufe/18); ohne gelten die englischen Vorgaben. */
  promptText?: PromptTextOf
  now(): number
  uuid(): string
}

function relevantProfile({
  activation,
  provider,
  model,
  effort,
  template,
  capabilityProfile,
  allowedTargets,
  body
}: AgentProfile): string {
  return JSON.stringify([activation, provider, model, effort, template, capabilityProfile, allowedTargets, body])
}

export function sameTurnProfile(before: AgentProfile, current: AgentProfile | undefined): boolean {
  return current !== undefined && relevantProfile(before) === relevantProfile(current)
}

export async function sourceIsCurrent(
  runtime: Pick<DeliveryRuntime, 'sourceMatches'>,
  root: AbsolutePath,
  row: DeliveryRecord,
  live: () => boolean
): Promise<boolean> {
  if (!live()) return false
  const matches = await runtime.sourceMatches?.(root, row).catch(() => false)
  return matches !== false && live()
}

type TurnDeadline = ReturnType<typeof turnDeadline>
export type Stop = 'user' | 'shutdown' | TurnDeadline['reason']

export type ActiveTurn = {
  row: DeliveryRecord
  controller: AbortController
  prefix: string
  profile: AgentProfile
  deadline: TurnDeadline
  boundSessionId?: SessionId
  stop?: Stop
  grace?: NodeJS.Timeout
  completion?: Promise<void>
}

function turnStop(turn: ActiveTurn, now: number): Stop | undefined {
  return turn.stop ?? (now >= turn.deadline.at ? turn.deadline.reason : undefined)
}

type FinalTurn = { status: DeliveryStatus; reason?: DeliveryReason }
type FinishedTurn = {
  root: AbsolutePath
  row: DeliveryRecord
  outcome: TurnOutcome
  profile: AgentProfile
  profileOf(id: string): AgentProfile | undefined
  message: InboxMessage
  stop(): Stop | undefined
  live(): boolean
}

async function finalizeTurn(
  runtime: Pick<DeliveryRuntime, 'writeAnswer' | 'sourceMatches'>,
  turn: FinishedTurn
): Promise<FinalTurn> {
  const stop = turn.stop()
  if (stop) return stoppedTurn(stop, turn.outcome)
  const outcome = await finishDecision(runtime, turn)
  const stopped = turn.stop()
  return stopped && outcome.status === 'uncertain' ? stoppedTurn(stopped, turn.outcome) : outcome
}

async function finishDecision(
  runtime: Pick<DeliveryRuntime, 'writeAnswer' | 'sourceMatches'>,
  turn: FinishedTurn
): Promise<FinalTurn> {
  const { outcome } = turn
  if (!(await sourceIsCurrent(runtime, turn.root, turn.row, turn.live)))
    return { status: 'uncertain', reason: 'interrupted' }
  if ('decision' in outcome) return writeDecision(runtime, turn, outcome.decision)
  if (outcome.reason === 'permission-required') return requestApproval(runtime, turn)
  return rejectedTurn(outcome.reason)
}

function stoppedTurn(stop: Stop, outcome: TurnOutcome): FinalTurn {
  if (stop === 'timeout' || stop === 'chain-timeout') return { status: 'uncertain', reason: stop }
  if (stop === 'user' && wasCanceled(outcome)) return { status: 'canceled', reason: 'canceled' }
  return { status: 'uncertain', reason: 'interrupted' }
}

function wasCanceled(outcome: TurnOutcome): boolean {
  return 'reason' in outcome && outcome.reason === 'canceled'
}

async function requestApproval(
  runtime: Pick<DeliveryRuntime, 'writeAnswer' | 'sourceMatches'>,
  turn: FinishedTurn
): Promise<FinalTurn> {
  const id = turn.row.approvalId
  if (!id) return { status: 'uncertain', reason: 'journal-unavailable' }
  const row = {
    ...turn.row,
    responseId: id,
    sessionId: undefined,
    updatedAt: turn.row.firstStartedAt ?? turn.row.updatedAt
  }
  const saved = await writeDecision(
    runtime,
    { ...turn, row },
    {
      kind: 'request_human',
      body: messages().agentMessages.permissionQuestion
    }
  )
  return approvalState(saved)
}

function approvalState(saved: FinalTurn): FinalTurn {
  // Falls der Agent den Menschen nicht anschreiben darf, bleibt der Hinweis beim Zusteller.
  if (saved.reason === 'unauthorized') return { status: 'awaiting_approval', reason: 'permission-contact-unavailable' }
  if (saved.status === 'completed') return { status: 'awaiting_approval', reason: 'permission-required' }
  return saved
}

const ambiguousReasons: readonly DeliveryReason[] = ['unclear', 'timeout', 'canceled']

function rejectedTurn(reason: DeliveryReason): FinalTurn {
  return { status: ambiguousReasons.includes(reason) ? 'uncertain' : 'failed', reason }
}

async function writeDecision(
  runtime: Pick<DeliveryRuntime, 'writeAnswer' | 'sourceMatches'>,
  { root, row, profile, profileOf, message, live }: FinishedTurn,
  decision: TurnDecision
): Promise<FinalTurn> {
  if (decision.kind === 'no_reply') return { status: 'completed' }
  if (!answerAllowed(decision, message, profile, profileOf, !!row.managed))
    return { status: 'failed', reason: 'unauthorized' }
  const saved = await runtime
    .writeAnswer?.(
      root,
      {
        id: row.responseId,
        createdAt: new Date(row.updatedAt).toISOString(),
        sessionId: row.sessionId,
        message,
        profile,
        decision
      },
      () => sourceIsCurrent(runtime, root, row, live)
    )
    .catch(() => ({ reason: 'failed' }) as const)
  if (saved && 'ok' in saved) return { status: 'completed' }
  if (saved?.reason === 'unauthorized') return { status: 'failed', reason: 'unauthorized' }
  return { status: 'uncertain', reason: 'answer-unconfirmed' }
}

export function answerTargets(decision: InboxAnswer['decision'], message: InboxMessage): string[] {
  if (decision.kind === 'delegate') return 'targets' in decision ? decision.targets : [decision.target]
  return [decision.kind === 'request_human' ? 'human:owner' : message.from]
}

function answerAllowed(
  decision: InboxAnswer['decision'],
  message: InboxMessage,
  profile: AgentProfile,
  profileOf: FinishedTurn['profileOf'],
  managed: boolean
): boolean {
  const targets = answerTargets(decision, message)
  if (targets.length > 1 && (!managed || !message.continuation)) return false
  const allowed = profileOf(profile.id)?.allowedTargets ?? []
  return targets.every((target) => {
    if (!profile.allowedTargets.includes(target) || !allowed.includes(target)) return false
    if (decision.kind !== 'delegate') return true
    const recipient = profileOf(target.slice('agent:'.length))
    if (!recipient || target !== 'agent:' + recipient.id || recipient.id === profile.id) return false
    return recipient.provider === 'mailbox' || recipient.activation !== 'disabled'
  })
}

async function reserveApproval(
  journal: Pick<DeliveryJournal, 'append'>,
  uuid: () => string,
  row: DeliveryRecord,
  outcome: TurnOutcome,
  stop: Stop | undefined
) {
  if (stop || !('reason' in outcome) || outcome.reason !== 'permission-required' || row.approvalId) return row
  // Die Frage belegt eine eigene Datei, damit eine spätere Antwort ihre reservierte ID behalten kann.
  const reserved = { ...row, approvalId: uuid() }
  return (await journal.append({ deliveries: [reserved] })) ? reserved : undefined
}

export function turnTemplate(
  runtime: DeliveryRuntime,
  root: AbsolutePath,
  profile: AgentProfile
): Promise<string | undefined> | undefined {
  return profile.template ? runtime.templateOf?.(root, profile.template).catch(() => undefined) : undefined
}

export function resolveDeliveryProvider(
  runtime: Pick<DeliveryRuntime, 'provider' | 'providerFor'>,
  provider: AgentProfile['provider']
): DeliveryTurnProvider | undefined {
  return runtime.providerFor ? runtime.providerFor(provider) : runtime.provider
}

export async function readProviderStatus(provider: DeliveryTurnProvider | undefined) {
  return provider?.turns ? provider.authStatus().catch(() => 'unknown' as const) : 'unavailable'
}

/** V2 veröffentlicht den Abschluss mit dem reservierten Anspruch. Ein fehlender
 * Beleg nach möglicher Wirkung lässt keine automatische Wiederholung zu. */
export async function completeTurn(
  runtime: DeliveryRuntime,
  journal: DeliveryJournal,
  row: DeliveryRecord,
  turn: ActiveTurn,
  now: () => number,
  details: Omit<FinishedTurn, 'row' | 'stop'>
) {
  const stop = () => turnStop(turn, now())
  const saved = await reserveApproval(journal, runtime.uuid, row, details.outcome, stop())
  if (!saved) return
  const managed = row.managed ? runtime.dispatch?.outcome(details.root, saved) : undefined
  const final = await finalizeTurn(managed ? { ...runtime, writeAnswer: managed.writeAnswer } : runtime, {
    ...details,
    row: saved,
    stop,
    live: () => !stop() && details.live()
  })
  if (!managed) return { row: saved, ...final }
  const receipt = await managed.confirm(final.status)
  if (!receipt) return { row: saved, status: 'uncertain', reason: final.reason ?? 'interrupted' } as const
  return { row: { ...saved, responseId: receipt.resultId ?? saved.responseId }, ...final }
}
