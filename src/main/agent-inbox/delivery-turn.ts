import { bundledMessage, type BundlePolicy, type ReservedItem } from './delivery-bundles'
import type { ManagedInbox } from './managed'
import type { InboxDispatch } from './dispatch'
import type { TurnDecision, TurnInput } from '../../shared/agent-provider'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { InboxMessage } from '../../shared/agent-inbox/model'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import type { DeliveryReason, DeliveryStatus } from '../../shared/agent-inbox/delivery'
import { efforts } from '../../shared/new-session'
import { messages } from '../../shared/i18n/current'
import { turnPrompt, type turnDeadline } from './delivery-policy'
import { collectTurn, collectWithRebuild, type RebuiltTurn, type TurnOutcome } from './turn-outcome'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import type { DeliveryJournal, DeliveryRecord } from './delivery-journal'
import type { AgentProvider, AgentTurns } from '../ports/agent-provider'
import type { UnattendedAccount } from '../ports/unattended-account'

export async function runInboxTurn(
  runtime: DeliveryRuntime,
  turns: AgentTurns,
  input: TurnInput,
  turn: ActiveTurn,
  callbacks: { live(): boolean; rebuild(): Promise<RebuiltTurn | undefined>; changed(): void; bound(): void }
): Promise<TurnOutcome> {
  const {
    row,
    profile,
    controller: { signal }
  } = turn
  const bindSession = (sessionId: SessionId) => {
    turn.boundSessionId = sessionId
    callbacks.bound()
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

/**
 * Hält die bestätigte Session fest, noch vor der Antwort: Codex und Gemini vergeben ihre ID selbst, und nach einem Absturz
 * belegt eine Weitergabe den Auftrag nur mit derselben Session (agent-inbox/17). `rows`: was davon noch läuft.
 */
export async function noteSession(
  journal: DeliveryJournal,
  { row, boundSessionId: sessionId }: ActiveTurn,
  rows: readonly DeliveryRecord[] | undefined
): Promise<void> {
  if (!rows || row.managed || !sessionId || (sessionId === row.sessionId && !row.sessionState)) return
  await journal.append({ deliveries: rows.map((running) => ({ ...running, sessionId, sessionState: undefined })) })
}

/**
 * Die Session im Ergebnis des Turns. Scheitert ein neuer Turn, bevor der Anbieter sie bestätigt hat, bleibt keine: Der
 * nächste Auftrag setzte sonst eine fort, die es nicht gibt, und verbrauchte dafür einen Start (agent-inbox/17). Hat der
 * Anbieter sie danach verworfen, bleibt nur ihre ID am Auftrag: Eine Weitergabe belegt ihn damit (agent-inbox/61).
 */
export function endedSession(
  turn: ActiveTurn,
  outcome: TurnOutcome
): Partial<Pick<DeliveryRecord, 'sessionId' | 'sessionState'>> {
  const sessionState = outcome.sessionEnded ? ('ended' as const) : undefined
  if (turn.boundSessionId) return { sessionId: turn.boundSessionId, sessionState }
  if (turn.resumes || turn.row.managed || !('reason' in outcome)) return { sessionState }
  return { sessionId: undefined, sessionState: undefined }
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
  items: readonly [...ReservedItem[], ReservedItem],
  profile: AgentProfile,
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
  const { row, thread, message: last } = items[items.length - 1]!
  const message = bundledMessage([...items.slice(0, -1).map((item) => item.message), last])
  // Was im Auftrag steht, steht nicht noch einmal im Verlauf.
  const history = row.history.filter(({ id }) => !items.some((item) => item.message.id === id))
  return {
    cwd,
    threadId: row.threadId,
    agentId: row.recipient,
    deliveryId: row.id,
    runId: row.runId,
    session: { kind, id: row.sessionId },
    deadline,
    prompt: turnPrompt(profile, thread, message, history, template, text),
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
  /** Bei einem Bündel alle Absender; sonst gilt der von `message`. */
  senders?: readonly string[] | undefined
  profile: AgentProfile
  decision: Exclude<TurnDecision, { kind: 'no_reply' }>
}

type DeliveryTurnProvider = Pick<AgentProvider, 'turns' | 'authStatus'>

export interface DeliveryRuntime {
  managed?: ManagedInbox
  dispatch?: InboxDispatch
  provider: DeliveryTurnProvider
  /** Optionale Multi-Provider-Auflösung je Profil-Anbieter; ohne sie gilt `provider`. `account`: das Konto von Claude. */
  providerFor?(provider: AgentProfile['provider'], account?: string): DeliveryTurnProvider | undefined
  /** Das Standardkonto des Ordners (mehrere-konten/08); ohne es kennt der Zusammenbau nur ein Konto. */
  accounts?: UnattendedAccount | undefined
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
  /** Wie Nachrichten zu einem Turn werden (agent-inbox/55); ohne startet jede einzeln und sofort. */
  bundling?: BundlePolicy | undefined
  now(): number
  /** Vergangene Zeit in Millisekunden, die ein Verstellen der Uhr nicht ändert; ohne Angabe gilt `now`. */
  elapsed?(): number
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
  rows: readonly DeliveryRecord[],
  live: () => boolean
): Promise<boolean> {
  for (const row of rows) {
    if (!live()) return false
    if ((await runtime.sourceMatches?.(root, row).catch(() => false)) === false) return false
  }
  return live()
}

type TurnDeadline = ReturnType<typeof turnDeadline>
export type Stop = 'user' | 'shutdown' | TurnDeadline['reason']

export type ActiveTurn = {
  row: DeliveryRecord
  /** Die übrigen Nachrichten des Bündels; `row` ist die führende. */
  members: DeliveryRecord[]
  controller: AbortController
  prefix: string
  profile: AgentProfile
  deadline: TurnDeadline
  boundSessionId?: SessionId
  /** Der Turn setzt eine Session fort, die der Anbieter schon kennt. */
  resumes: boolean
  stop?: Stop
  /** Wessen Aufträge ein Stopp zurücknimmt: die aller Nachrichten oder nur die der beendeten Ketten. */
  canceled?: ReadonlySet<string> | 'all'
  grace?: NodeJS.Timeout
  completion?: Promise<void>
}

/** Was mit einer Zeile des Turns geschieht; ein Bündel endet nicht immer für alle gleich. */
export type SettledRow = { row: DeliveryRecord } & FinalTurn

/**
 * Der Ausgang je Nachricht. Endete nur eine Kette, ist der gemeinsame Turn für die übrigen unterbrochen, nicht
 * zurückgenommen: Sie bleiben sichtbar und lassen sich wiederholen. Nach einem Erfolg nennt jede die gemeinsame Antwort.
 */
export function settledRows(
  { canceled }: Pick<ActiveTurn, 'canceled'>,
  members: readonly DeliveryRecord[],
  { row, ...result }: SettledRow
): SettledRow[] {
  const { responseId } = row
  return [...members, row].map((entry) => {
    if (result.status === 'completed') return { ...result, row: { ...entry, responseId } }
    const interrupted = result.status === 'canceled' && canceled instanceof Set && !canceled.has(entry.correlationId)
    return { row: entry, ...(interrupted ? { status: 'uncertain', reason: 'interrupted' } : result) }
  })
}

function turnStop(turn: ActiveTurn, now: number): Stop | undefined {
  return turn.stop ?? (now >= turn.deadline.at ? turn.deadline.reason : undefined)
}

type FinalTurn = { status: DeliveryStatus; reason?: DeliveryReason }
type FinishedTurn = {
  root: AbsolutePath
  row: DeliveryRecord
  members: readonly DeliveryRecord[]
  outcome: TurnOutcome
  profile: AgentProfile
  profileOf(id: string): AgentProfile | undefined
  message: InboxMessage
  senders: readonly string[]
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
  if (!(await sourceIsCurrent(runtime, turn.root, [...turn.members, turn.row], turn.live)))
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
  turn: FinishedTurn,
  decision: TurnDecision
): Promise<FinalTurn> {
  const { root, row, members, profile, message, senders, live } = turn
  if (decision.kind === 'no_reply') return { status: 'completed' }
  if (!answerAllowed(decision, turn)) return { status: 'failed', reason: 'unauthorized' }
  const saved = await runtime
    .writeAnswer?.(
      root,
      {
        id: row.responseId,
        createdAt: new Date(row.updatedAt).toISOString(),
        sessionId: row.sessionId,
        message,
        senders,
        profile,
        decision
      },
      () => sourceIsCurrent(runtime, root, [...members, row], live)
    )
    .catch(() => ({ reason: 'failed' }) as const)
  if (saved && 'ok' in saved) return { status: 'completed' }
  if (saved?.reason === 'unauthorized') return { status: 'failed', reason: 'unauthorized' }
  return { status: 'uncertain', reason: 'answer-unconfirmed' }
}

export function answerTargets({
  decision,
  message,
  senders
}: Pick<InboxAnswer, 'decision' | 'message' | 'senders'>): string[] {
  if (decision.kind === 'delegate') return 'targets' in decision ? decision.targets : [decision.target]
  if (decision.kind === 'request_human') return ['human:owner']
  return senders?.length ? [...senders] : [message.from]
}

function answerAllowed(
  decision: InboxAnswer['decision'],
  { message, senders, profile, profileOf, row }: FinishedTurn
): boolean {
  const targets = answerTargets({ decision, message, senders })
  if (decision.kind === 'delegate' && targets.length > 1 && (!row.managed || !message.continuation)) return false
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
  const managed = row.managed ? runtime.dispatch?.outcome(details.root, [...details.members, saved]) : undefined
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
