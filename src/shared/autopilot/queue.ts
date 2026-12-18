/**
 * Welche Tickets der Wächter holt (always-on-agents/02, Spec Q2, Q3, Q9, Q12,
 * Q13, Q24, Q35, Q37): aus Board, Worktrees und Sessions, welche Tickets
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
import { ticketWorktreeAmong } from '../git/worktree-preselect'
import type { WorktreeView } from '../git/worktrees'
import type { Session } from '../session'
import { compareText } from '../util/compare'
import {
  columnOf,
  inTriage,
  isLiveSession,
  isOpenWork,
  isReviewColumn,
  linkedSessions,
  openBlockers,
  sessionLookup
} from '../workflow/board'
import { unlistedEpicIds } from '../workflow/epics'
import type { Feature, Ticket, WorkflowConfig } from '../workflow/model'
import { isFeaturePicked, triggerColumn, type AutopilotConfig, type AutopilotScope, type TriggerColumn } from './config'
import { autopilotEntryOf } from './unattended-start'

/** Eine Session, wie die Regel sie braucht: ob sie lebt, unter welchen IDs, in welchem Worktree. */
type QueueSession = Pick<Session, 'id' | 'status'> &
  Partial<Pick<Session, 'replaces' | 'archived' | 'location' | 'worktree'>>

/** Ein Worktree aus `git worktree list`, wie der Beobachter ihn meldet. */
type QueueWorktree = Pick<WorktreeView, 'path' | 'owner' | 'state' | 'since'>

export interface QueueInput {
  workflow: WorkflowConfig
  autopilot: Pick<AutopilotConfig, 'trigger' | 'scope'>
  /** Für Epic, Einstellen und Geltungsbereich. */
  features: readonly Pick<Feature, 'id' | 'epic' | 'sunset'>[]
  /** Die geltenden Fassungen aller Tickets, auch außerhalb des Geltungsbereichs (für `Blocked by`). */
  tickets: readonly Ticket[]
  /**
   * Die Tickets aus einem Worktree, die im Hauptordner erledigt sind (`WorkflowSnapshot.doneInMain`): Nur sie
   * zählen als erledigtes `Blocked by` (Q50). Ohne gilt keine Fassung aus einem Worktree als erledigt.
   */
  doneInMain?: readonly string[] | undefined
  worktrees: readonly QueueWorktree[]
  sessions: readonly QueueSession[]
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
 */
export const HOLD_REASONS = [
  'closed',
  'triage',
  'human',
  'type',
  'live',
  'unknown',
  'worktree-missing',
  'blocked'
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
  ticket: Ticket
  worktree: string
}

/** Ein Ticket aus `unpicked`: abholbar wie `PickableTicket` oder, mit `reason`, zurückgehalten. */
type UnpickedTicket = PickableTicket & { reason?: HoldReason }

/**
 * Die Warteschlange, jede Liste in der Reihenfolge von Q9. Jedes Ticket steht
 * in höchstens einer Liste; eingestellte Features fehlen ganz. Der
 * Geltungsbereich begrenzt nur, was abgeholt wird (Q51): `pickable` und
 * `held` nennen nur Tickets der ausgewählten Features (außer `worktree-missing`),
 * `claimed` und `stuck` die aller Features.
 * - `pickable`: holt der Wächter, vorn zuerst.
 * - `held`: in der Auslöserspalte, aber nicht abholbar, mit Grund.
 * - `unpicked`: in der Auslöserspalte, das Feature nicht ausgewählt. Holt der
 *   Wächter nie; nur damit ein gescheiterter Start gemerkt bleibt (Q57).
 * - `stuck` (*hängengeblieben*, Q13): mit Worktree, ohne arbeitende Session
 *   (`isWorkingSession`: eine freie wartet nur, etwa nach rotem Check, Q7),
 *   außerhalb von Auslöser- und Prüfspalte, offen. Startet der Wächter nie selbst.
 * - `claimed` (beansprucht, Q12, Q24): die übrigen mit Worktree außerhalb der Auslöserspalte.
 */
export interface AutopilotQueue {
  trigger: TriggerColumn
  pickable: PickableTicket[]
  held: HeldTicket[]
  unpicked: UnpickedTicket[]
  claimed: WorktreeTicket[]
  stuck: WorktreeTicket[]
}

type FeatureFacts = QueueInput['features'][number]

/** Holt der Autopilot aus diesem Feature (Q3, Q51)? */
function inScope(feature: FeatureFacts | undefined, id: string, scope: AutopilotScope): boolean {
  return isFeaturePicked(scope, { id, epic: feature?.epic ?? '' })
}

/**
 * Der Rang des Epics eines Features (Q9): die Epics in der Reihenfolge von
 * `workflow.json`, danach die nur über `epic:` bekannten alphabetisch (wie die
 * Epic-Karten, `epicCards`), zuletzt die Features ohne Epic.
 */
function epicRank(features: QueueInput['features'], config: WorkflowConfig): (feature: string) => number {
  const order = [...config.epics.map(({ id }) => id), ...unlistedEpicIds(features, config.epics)]
  const epicOf = new Map(features.map(({ id, epic }) => [id, epic]))
  return (feature) => {
    const at = order.indexOf(epicOf.get(feature) ?? '')
    return at < 0 ? order.length : at
  }
}

/** Epic, dann Feature alphabetisch, dann kleinste Ticketnummer (Q9). */
function byQueueOrder(rank: (feature: string) => number): (a: Ticket, b: Ticket) => number {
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

/** Ein abgerissener Chat hat weder Ort noch Status. Nur ein bestätigtes Ende gibt sein Ticket frei. */
function holdsTicket(session: QueueSession) {
  if (session.archived) return false
  return session.status !== 'ended' || session.location !== 'nowhere'
}

/** Dieselbe Zuordnung für Auswahl, letzte Startprüfung, erneuten Versuch und Einstieg im Dialog. */
export function ticketClaim<T extends QueueSession>(
  ticket: Pick<Ticket, 'sessions'>,
  find: (id: string) => T | undefined
): { reason: 'live' | 'unknown'; session?: T } | undefined {
  const session = linkedSessions(ticket, find).find(holdsTicket)
  if (session) return { reason: isLiveSession(session) && session.status ? 'live' : 'unknown', session }
  if (ticket.sessions.some((id) => !find(id))) return { reason: 'unknown' }
  return undefined
}

type TicketState =
  | { kind: 'pickable'; worktree?: string }
  | { kind: 'held'; reason: HoldReason }
  | { kind: 'claimed' | 'stuck'; worktree: string }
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

function stateOf(ticket: Ticket, facts: Facts): TicketState {
  const { input, column, worktree, working } = facts
  const at = columnOf(ticket, input.workflow)
  if (column !== undefined && at === column) {
    const reason = holdReason(ticket, facts)
    if (reason) return { kind: 'held', reason }
    return worktree ? { kind: 'pickable', worktree: worktree.path } : { kind: 'pickable' }
  }
  if (!worktree) return undefined
  const stuck = !working && isOpenWork(ticket) && !isReviewColumn(at, input.workflow)
  return { kind: stuck ? 'stuck' : 'claimed', worktree: worktree.path }
}

/** Der Stand eines Tickets aus seinem Worktree und den Sessions an ihm und darin. */
function ticketState(ticket: Ticket, input: QueueInput, column: string | undefined, find: FindSession): TicketState {
  const worktree = ticketWorktreeAmong(input.worktrees, ticket)
  const inside = worktree ? input.sessions.filter((session) => session.worktree === worktree.path) : []
  const claim = ticketClaim(ticket, find)?.reason ?? (inside.some(isLiveSession) ? 'live' : undefined)
  const working = inside.some(isWorkingSession) || linkedSessions(ticket, find).some(isWorkingSession)
  return stateOf(ticket, { input, column, worktree, claim, working })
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
    .sort(byQueueOrder(epicRank(input.features, workflow)))
  for (const ticket of tickets) {
    const state = ticketState(ticket, input, column, find)
    if (state) place(queue, ticket, state, inScope(features.get(ticket.feature), ticket.feature, autopilot.scope))
  }
  return queue
}

/**
 * Trägt ein Ticket in seine Liste ein; aus der Auslöserspalte nach `pickable`
 * oder `held` nur, wenn sein Feature ausgewählt ist (`picked`, Q51), sonst
 * nach `unpicked` (Q57). Ein fehlender Worktree steht immer unter `held`: Der
 * Dialog zeigt ihn unter „Hängengeblieben“.
 */
function place(queue: AutopilotQueue, ticket: Ticket, state: NonNullable<TicketState>, picked: boolean): void {
  if (state.kind === 'claimed' || state.kind === 'stuck') queue[state.kind].push({ ticket, worktree: state.worktree })
  else if (state.kind === 'held' && (picked || state.reason === 'worktree-missing'))
    queue.held.push({ ticket, reason: state.reason })
  else if (!picked)
    queue.unpicked.push(state.kind === 'held' ? { ticket, reason: state.reason } : pickableOf(ticket, state.worktree))
  else if (state.kind === 'pickable') queue.pickable.push(pickableOf(ticket, state.worktree))
}

const pickableOf = (ticket: Ticket, worktree: string | undefined): PickableTicket =>
  worktree ? { ticket, worktree } : { ticket }
