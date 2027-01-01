/**
 * Welche Tickets der Wächter holt (always-on-agents/02, Spec Q2, Q87, Q12,
 * Q13, Q24, Q35, Q37; Markierung „Autopilot“ statt Geltungsbereich Q3:
 * always-on-agents/20, Q86): aus Board, Worktrees und Sessions, welche Tickets
 * abholbar, zurückgehalten, beansprucht oder hängengeblieben sind, in der
 * Reihenfolge, in der der Wächter sie holt. Reine Funktion, kein Lesen von
 * Dateien oder Git; der Wächter (always-on-agents/04) gibt den Stand hinein.
 *
 * Die Tickets sind die geltenden Fassungen, wie das Board sie zeigt
 * (`mergeWorktreeSnapshots`, worktree-management/12): Ist ein Ticket in seinem
 * Worktree geändert, kommt seine Spalte von dort (worktree-management Q10).
 *
 * Was gerade startet, sieht die Regel nicht: Zwischen dem Anlegen des
 * Worktrees und dem Schreiben von `stage` und `sessions:` (always-on-agents/03)
 * wäre das Ticket abholbar für denselben Worktree, danach bis zur nächsten
 * Statusabfrage hängengeblieben. Solche Tickets nimmt der Wächter selbst aus.
 */
import { ownsTicket, ticketWorktreeAmong } from '../git/worktree-preselect'
import type { WorktreeView } from '../git/worktrees'
import type { Session } from '../session'
import { compareText } from '../util/compare'
import {
  columnOf,
  inTriage,
  isLiveSession,
  isOpenWork,
  isReviewColumn,
  sessionsAtWork,
  openBlockers,
  sessionLookup
} from '../workflow/board'
import { priorityOrder } from '../workflow/priority'
import type { Feature, Ticket, WorkflowConfig } from '../workflow/model'
import { goesOnIn, ticketClaim } from '../workflow/ticket-claim'
import { triggerColumn, type AutopilotConfig, type TriggerColumn } from './config'
import { autopilotEntryOf } from './unattended-start'

/** Eine Session, wie die Regel sie braucht: ob sie lebt, unter welchen IDs, in welchem Worktree. */
type QueueSession = Pick<Session, 'id' | 'status'> &
  Partial<Pick<Session, 'replaces' | 'archived' | 'location' | 'worktree'>>

/** Ein Worktree aus `git worktree list`, wie der Beobachter ihn meldet. */
type QueueWorktree = Pick<WorktreeView, 'path' | 'owner' | 'state' | 'since'> & Partial<Pick<WorktreeView, 'branch'>>

export interface RemoteClaim {
  feature: string
  number: string
  branch: string
  time: number
  url?: string | undefined
}
export interface RemoteTicket {
  ticket: string
  branch: string
  url?: string | undefined
  until: number
}
export interface QueueInput {
  issues?: ReadonlyMap<string, 'dirty' | 'diverged'> | undefined
  claims?: readonly RemoteClaim[] | undefined
  now?: number
  workflow: WorkflowConfig
  autopilot: Pick<AutopilotConfig, 'trigger'>
  /** Für Epic, Einstellen und die Markierung „Autopilot“ (Q86). */
  features: readonly Pick<Feature, 'id' | 'title' | 'epic' | 'sunset' | 'autopilot'>[]
  /** Die geltenden Fassungen aller Tickets, auch nicht markierter Features (für `Blocked by`). */
  tickets: readonly Ticket[]
  /**
   * Die Tickets aus einem Worktree, die im Hauptordner erledigt sind (`WorkflowSnapshot.doneInMain`): Nur sie
   * zählen als erledigtes `Blocked by` (Q50). Ohne gilt keine Fassung aus einem Worktree als erledigt.
   */
  doneInMain?: readonly string[] | undefined
  worktrees: readonly QueueWorktree[]
  sessions: readonly QueueSession[]
  /**
   * Die Sessions mit offener Entscheidungsanmeldung (Q94): angehalten und frei, halten ihr Ticket aber, bis der
   * Nutzer antwortet. Sie zählen als arbeitend, ihr Ticket ist nicht hängengeblieben.
   */
  deciding?: readonly string[] | undefined
  /** Chats, die auch beendet von selbst weitermachen (remote-control/543): Sie halten ihr Ticket. */
  waking?: readonly string[] | undefined
}

/**
 * Warum ein Ticket in der Auslöserspalte nicht abholbar ist:
 * - `closed`: archiviert, `wontfix` oder geschlossen (ein Start von Hand ginge auch nicht).
 * - `triage`: `needs-triage` oder `needs-info` (Q2).
 * - `human`: `ready-for-human`; das setzt ein Mensch um, nie der Autopilot.
 * - `type`: nicht `task` oder `bug` (Q2), gelesen wie beim Start (`autopilotEntryOf`).
 * - `live`: An ihm oder in seinem Worktree lebt eine Session, auch eine freie (Q2, Q24).
 * - `unknown`: Die verknüpfte Session fehlt oder ihr Ende ist ungewiss.
 * - `worktree-missing`: Sein Worktree fehlt, Git führt den Eintrag noch; erst Aufräumen oder Entfernen gibt es frei (Q37).
 * - `blocked`: Ein `Blocked by` ist im Hauptordner nicht `resolved` oder fehlt (Q2, Q50).
 * - `workflow`: Ein Workflow hält es (workflows/28); das ergänzt erst der Wächter (`watchState`).
 * - `journal`: Das Laufjournal der Workflows ist nicht lesbar, einer könnte es halten; auch das ergänzt der Wächter.
 */
export const HOLD_REASONS = [
  'closed',
  'triage',
  'human',
  'type',
  'live',
  'unknown',
  'worktree-missing',
  'blocked',
  'workflow',
  'journal'
] as const

export type HoldReason = (typeof HOLD_REASONS)[number]

/** Ein abholbares Ticket; `worktree`: der Ordner seines Worktrees, in dem die neue Session startet (Q24), sonst ohne. */
interface PickableTicket {
  ticket: Ticket
  worktree?: string
}

interface HeldTicket {
  ticket: Ticket
  reason: HoldReason
}

interface WorktreeTicket {
  syncProblem?: 'dirty' | 'diverged'
  ticket: Ticket
  worktree: string
}

/** Ein Ticket aus `unpicked`: abholbar wie `PickableTicket` oder, mit `reason`, zurückgehalten. */
type UnpickedTicket = PickableTicket & { reason?: HoldReason }

/**
 * Die Warteschlange, jede Liste in der Reihenfolge von Q87. Jedes Ticket steht
 * in höchstens einer Liste; eingestellte Features fehlen ganz. Die
 * Markierung „Autopilot“ (Q86) begrenzt nur, was abgeholt wird (Q51):
 * `pickable` und `held` nennen nur Tickets markierter Features (außer
 * `worktree-missing`), `claimed` und `stuck` die aller Features. Ohne
 * markiertes Feature holt der Wächter nichts.
 * - `pickable`: holt der Wächter, vorn zuerst.
 * - `held`: in der Auslöserspalte, aber nicht abholbar, mit Grund.
 * - `unpicked`: in der Auslöserspalte, das Feature nicht markiert. Holt der
 *   Wächter nie; nur damit ein gescheiterter Start gemerkt bleibt (Q57).
 * - `stuck` (*hängengeblieben*, Q13): mit Worktree, ohne arbeitende Session
 *   (`isWorkingSession`: eine freie wartet nur, etwa nach rotem Check, Q7),
 *   außerhalb von Auslöser- und Prüfspalte, offen. Startet der Wächter nie selbst.
 * - `claimed` (beansprucht, Q12, Q24): die übrigen mit Worktree außerhalb der Auslöserspalte.
 */
export interface AutopilotQueue {
  waitingReview?: number
  remote?: RemoteTicket[]
  expired?: string[]
  trigger: TriggerColumn
  pickable: PickableTicket[]
  held: HeldTicket[]
  unpicked: UnpickedTicket[]
  claimed: WorktreeTicket[]
  stuck: WorktreeTicket[]
  /** Abholbar, aber der letzte Lauf endete an der Grenze (`holdAtLimit`, laufgrenzen/05); ergänzt erst der Wächter. */
  atLimit?: PickableTicket[]
}

type FeatureFacts = QueueInput['features'][number]

/** Holt der Autopilot aus diesem Feature (Q86, Q51)? Nur markiert; eins, das das Board nicht kennt, nie. */
const isMarked = (feature: FeatureFacts | undefined): boolean => feature?.autopilot === true

/** Wie im Feature Backlog, dann kleinste Ticketnummer (Q87). */
function byQueueOrder(features: QueueInput['features'], workflow: WorkflowConfig): (a: Ticket, b: Ticket) => number {
  const ranks = new Map(priorityOrder(features, workflow).map(({ id }, index) => [id, index]))
  const rank = (id: string): number => ranks.get(id) ?? ranks.size
  return (a, b) =>
    rank(a.feature) - rank(b.feature) ||
    compareText(a.feature, b.feature) ||
    Number(a.number) - Number(b.number) ||
    compareText(a.path, b.path)
}

/**
 * Arbeitet die Session noch: Ihr Prozess lebt (`isLiveSession`), und sie ist
 * nicht *frei*; eine eben gefundene ohne Status zählt als arbeitend. Eine freie
 * Session wartet nur (etwa nach rotem Check, Q7): Außerhalb der Auslöserspalte
 * hält sie das Ticket nicht, es ist hängengeblieben (Q13). Auch für „Erneut starten“.
 */
export function isWorkingSession(session: QueueSession): boolean {
  return isLiveSession(session) && session.status !== 'free'
}

type FindSession = (id: string) => QueueSession | undefined

type TicketState =
  | { kind: 'pickable'; worktree?: string }
  | { kind: 'held'; reason: HoldReason }
  | { kind: 'claimed' | 'stuck'; worktree: string; syncProblem?: 'dirty' | 'diverged' }
  | undefined

/**
 * `claim`: Eine verknüpfte oder im Worktree lebende Session hält das Ticket.
 * `working`: eine davon arbeitet (`isWorkingSession`).
 */
interface Facts {
  input: QueueInput
  column: string | undefined
  worktree: QueueWorktree | undefined
  claim: 'live' | 'unknown' | undefined
  working: boolean
}

/** Ist ein `Blocked by` im Hauptordner nicht erledigt oder fehlt (Q2, Q50)? */
const isBlocked = (ticket: Ticket, input: QueueInput): boolean =>
  openBlockers(ticket, input.tickets, input.doneInMain ?? []).length > 0

function holdReason(ticket: Ticket, { input, worktree, claim }: Facts): HoldReason | undefined {
  if (!isOpenWork(ticket)) return 'closed'
  if (inTriage(ticket)) return 'triage'
  if (ticket.status === 'ready-for-human') return 'human'
  if (!autopilotEntryOf(ticket.type)) return 'type'
  if (claim) return claim
  if (worktree?.state?.kind === 'missing') return 'worktree-missing'
  if (isBlocked(ticket, input)) return 'blocked'
  return undefined
}

function triggerState(ticket: Ticket, facts: Facts): TicketState {
  const reason = holdReason(ticket, facts)
  if (reason) return { kind: 'held', reason }
  return { kind: 'pickable', ...(facts.worktree && { worktree: facts.worktree.path }) }
}

function stateOf(ticket: Ticket, facts: Facts): TicketState {
  const { input, column, worktree, working } = facts
  const failed = syncFailure(facts)
  if (failed) return failed
  const at = columnOf(ticket, input.workflow)
  if (column !== undefined && at === column) return triggerState(ticket, facts)
  if (!worktree) return undefined
  const stuck = !working && isOpenWork(ticket) && !isReviewColumn(at, input.workflow)
  return { kind: stuck ? 'stuck' : 'claimed', worktree: worktree.path }
}

/** Der Stand eines Tickets aus seinem Worktree und den Sessions an ihm und darin. */
function ticketState(ticket: Ticket, input: QueueInput, column: string | undefined, find: FindSession): TicketState {
  const worktree = ticketWorktreeAmong(input.worktrees, ticket)
  const inside = worktree ? input.sessions.filter((session) => session.worktree === worktree.path) : []
  const deciding = input.deciding ?? []
  const awaited = [...deciding, ...(input.waking ?? [])]
  const stays = (session: QueueSession) => isLiveSession(session) || goesOnIn(session, awaited)
  const claim = ticketClaim(ticket, find, awaited)?.reason ?? (inside.some(stays) ? 'live' : undefined)
  const holds = (session: QueueSession) => isWorkingSession(session) || goesOnIn(session, awaited)
  const working = inside.some(holds) || sessionsAtWork(ticket, find).some(holds)
  return stateOf(ticket, { input, column, worktree, claim, working })
}

/**
 * Der fremde Anspruch auf das Ticket (ADR 0029 „Der Autopilot holt und spult vor“), auch für den Workflow-Auslöser
 * (`ticketHeld`): sein Branch auf dem Remote. Neuester zuerst. Mit Worktree gilt der lokale Stand (Q108).
 */
export function remoteClaimOn(
  ticket: Ticket,
  { claims, worktrees }: Pick<QueueInput, 'claims' | 'worktrees'>
): RemoteClaim | undefined {
  if (!claims || !isOpenWork(ticket)) return undefined
  return claims.find(
    ({ feature, number, branch }) =>
      ownsTicket({ kind: 'ticket', feature, number }, ticket) &&
      !worktrees.some((tree) => tree.branch === branch && tree.state?.kind !== 'missing')
  )
}

/** Ordnet ein Ticket mit fremdem Anspruch ein: *auf anderem Rechner*, nach sieben Tagen abgelaufen. */
function remoteTicket(input: QueueInput, ticket: Ticket, queue: AutopilotQueue) {
  const claim = remoteClaimOn(ticket, input)
  if (!claim) return false
  const until = claim.time + 7 * 24 * 60 * 60 * 1000 + 1
  if (until <= (input.now ?? 0)) (queue.expired ??= []).push(ticket.path)
  else (queue.remote ??= []).push({ ticket: ticket.path, branch: claim.branch, url: claim.url, until })
  return true
}

/** Die Warteschlange des Wächters; siehe `AutopilotQueue`. */
export function autopilotQueue(input: QueueInput): AutopilotQueue {
  const { workflow, autopilot } = input
  const trigger = triggerColumn(autopilot.trigger, workflow)
  const column = trigger.kind === 'none' ? undefined : trigger.column
  const features = new Map(input.features.map((feature) => [feature.id, feature]))
  const find = sessionLookup(input.sessions)

  const queue: AutopilotQueue = { trigger, pickable: [], held: [], unpicked: [], claimed: [], stuck: [] }
  const tickets = input.tickets
    .filter((ticket) => !features.get(ticket.feature)?.sunset)
    .sort(byQueueOrder(input.features, workflow))
  for (const ticket of tickets) {
    if (remoteTicket(input, ticket, queue)) continue
    const state = ticketState(ticket, input, column, find)
    if (state) place(queue, ticket, state, isMarked(features.get(ticket.feature)))
  }
  return queue
}

/**
 * Trägt ein Ticket in seine Liste ein; aus der Auslöserspalte nach `pickable`
 * oder `held` nur, wenn sein Feature markiert ist (`picked`, Q86, Q51), sonst
 * nach `unpicked` (Q57). Ein fehlender Worktree steht immer unter `held`: Der
 * Dialog zeigt ihn unter „Hängengeblieben“.
 */
function place(queue: AutopilotQueue, ticket: Ticket, state: NonNullable<TicketState>, picked: boolean): void {
  if (state.kind !== 'held' && state.kind !== 'pickable')
    queue[state.kind].push({
      ticket,
      worktree: state.worktree,
      ...syncDetails(state.syncProblem)
    })
  else if (state.kind === 'held' && (picked || state.reason === 'worktree-missing'))
    queue.held.push({ ticket, reason: state.reason })
  else if (!picked)
    queue.unpicked.push(state.kind === 'held' ? { ticket, reason: state.reason } : pickableOf(ticket, state.worktree))
  else if (state.kind === 'pickable') queue.pickable.push(pickableOf(ticket, state.worktree))
}

const pickableOf = (ticket: Ticket, worktree: string | undefined): PickableTicket =>
  worktree ? { ticket, worktree } : { ticket }

function syncDetails(syncProblem: 'dirty' | 'diverged' | undefined) {
  return syncProblem ? { syncProblem } : {}
}

function syncFailure({ worktree, input, working }: Facts): TicketState {
  if (!worktree || working) return
  const syncProblem = input.issues?.get(worktree.path)
  if (syncProblem) return { kind: 'stuck', worktree: worktree.path, syncProblem }
}
