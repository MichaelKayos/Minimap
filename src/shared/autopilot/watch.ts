/**
 * Die Entscheidungen des Wächters (always-on-agents/04, Spec Q8, Q13, Q14,
 * Q20, Q24, Q28, Q36): welche abholbaren Tickets er jetzt startet, was er sich
 * nach einem Start merkt, wann er anhält, und welchen Stand der Dialog
 * „Autopilot“ sieht (always-on-agents/08). Reine Funktionen; Zeit kommt als
 * Parameter. Ausgeführt von `src/main/autopilot/watcher.ts`.
 *
 * Drei Mengen nimmt der Wächter aus der Warteschlange (`autopilotQueue`) aus:
 * - `starting`: Tickets, deren Start gerade läuft. Nie zwei Starts eines Tickets.
 * - `settling`: Tickets, deren Start gelang, bis die Warteschlange sie als
 *   beansprucht sieht (Session gelistet, Worktree gemeldet); die Lücke, die der
 *   Kopf von `queue.ts` nennt.
 * - `failures`: Tickets, deren letzter Start scheiterte. Sie stehen mit Worktree
 *   wieder in der Auslöserspalte, wären also nach Q24 abholbar; der Wächter
 *   startet sie nie selbst, nur „Erneut starten“ (Q13, Q36).
 */
import * as v from 'valibot'
import type { SelectionOffer } from './selection-offer'
import type { SessionId } from '../brands'
import { ticketWorktreeAmong } from '../git/worktree-preselect'
import type { WorktreeView } from '../git/worktrees'
import { folderKey, type PathPlatform } from '../path-containment'
import type { Session } from '../session'
import { asObject } from '../util/as-object'
import { orUndefined } from '../util/lenient'
import { isLiveSession, sessionLookup } from '../workflow/board'
import { ticketLocation } from '../workflow/markdown'
import { MAX_CONCURRENCY, type AutopilotConfig, type TriggerColumn } from './config'
import { isWorkingSession, type AutopilotQueue, type RemoteTicket, type HoldReason } from './queue'
import { occupiedSlots } from './slots'
import {
  failureFacts,
  storedFailureFacts,
  UNATTENDED_START_REASONS,
  type StartFailureFacts,
  type UnattendedStartReason,
  type UnattendedStartOutcome
} from './unattended-start'

/** Nach so vielen gescheiterten Starts hintereinander hält der Wächter an (Q14). */
export const PAUSE_AFTER_FAILURES = 3

/** So lange höchstens gilt ein gelungener Start als „gerade gestartet“, bis die Warteschlange ihn als beansprucht sieht. */
export const SETTLE_MS = 60_000

/** Ein gescheiterter Start mit Ursache, Zeit und dem, was der Start dazu weiß (Q14, Q33, Q78), wie der Wächter ihn sich merkt. */
export interface FailedStart extends StartFailureFacts {
  /** Ein früherer Kopierfehler ist trotz eines anderen letzten Fehlers noch offen. */
  copyPending?: true | undefined
  /** Der Pfad des Tickets, relativ zur Umgebung. */
  ticket: string
  reason: UnattendedStartReason
  /** Wann (ms seit 1970). */
  at: number
}

/** Warum der Wächter angehalten hat: heute nur nach `PAUSE_AFTER_FAILURES` gescheiterten Starts (Q14). */
interface AutopilotPause {
  reason: 'start-failures'
  at: number
}

/** `AutopilotPause` als Schema, für das Gedächtnis und den Vertrag. */
export const pauseSchema = v.object({ reason: v.literal('start-failures'), at: v.number() })

/**
 * Was der Wächter je Ordner gespeichert behält, auch über einen Neustart:
 * die gescheiterten Starts der Automatik hintereinander (`streak`), ob er
 * angehalten hat, und die gescheiterten Starts je Ticket.
 */
export interface AutopilotMemory {
  streak: number
  paused?: AutopilotPause | undefined
  failures: FailedStart[]
}

const EMPTY_MEMORY: AutopilotMemory = { streak: 0, failures: [] }

/** Ein gelungener Start, bis die Warteschlange das Ticket als beansprucht sieht oder `until` vorbei ist. */
export interface SettlingStart {
  ticket: string
  sessionId: SessionId
  until: number
  /** Die Liste der Sessions hat seine Session schon genannt (`stillSettling`). */
  listed?: true
}

const failedStart = v.object({
  copyPending: orUndefined(v.literal(true)),
  ticket: v.string(),
  reason: v.picklist(UNATTENDED_START_REASONS),
  at: v.number(),
  ...storedFailureFacts
})

const storedMemory = v.object({
  streak: orUndefined(v.pipe(v.number(), v.integer(), v.minValue(0))),
  paused: orUndefined(pauseSchema),
  failures: orUndefined(v.array(v.unknown()))
})

/** Nur die gesetzten Felder eines gelesenen Starts. */
function failedStartOf(stored: unknown): FailedStart | undefined {
  const parsed = v.safeParse(failedStart, stored)
  if (!parsed.success) return undefined
  const { ticket, reason, at, copyPending, ...facts } = parsed.output
  return { ticket, reason, at, ...(copyPending && { copyPending }), ...failureFacts(facts) }
}

/** Liest, was der Wächter gespeichert hat; ungültige Teile fallen weg, ein ungültiger Start allein. */
export function readAutopilotMemory(stored: unknown): AutopilotMemory {
  const parsed = v.safeParse(storedMemory, asObject(stored))
  if (!parsed.success) return EMPTY_MEMORY
  const { streak, paused, failures } = parsed.output
  return {
    streak: streak ?? 0,
    ...(paused && { paused }),
    failures: (failures ?? []).map(failedStartOf).filter((one) => one !== undefined)
  }
}

/** Was der Wächter für eine Entscheidung weiß. */
export interface WatchFacts {
  queue: AutopilotQueue
  config: AutopilotConfig
  memory: AutopilotMemory
  starting: ReadonlySet<string>
  settling: readonly SettlingStart[]
  /** Fehlstarts, deren Worktree noch nicht gemeldet ist, und Starts ohne Fenster (`WaitingWorktree`). */
  waiting?: readonly WaitingWorktree[] | undefined
  /** Die Sessions, die einen Platz belegen (`occupyingSessions`). */
  running: ReadonlySet<SessionId>
  /** Plätze, die Fehlstarts mit `launched` freihalten, bis ihre Session auftaucht (`reservedSlots`). */
  reserved?: number | undefined
}

const clamp = (concurrency: number): number =>
  Math.min(MAX_CONCURRENCY, Math.max(1, Number.isInteger(concurrency) ? concurrency : 1))

/** Die Tickets, die der Wächter selbst nicht startet: laufende, gerade gelungene und gescheiterte Starts. */
function excluded({ starting, settling, memory, waiting = [] }: WatchFacts) {
  return new Set(
    [
      [...starting],
      settling.map(({ ticket }) => ticket),
      memory.failures.map(({ ticket }) => ticket),
      waiting.map(({ ticket }) => ticket)
    ].flat()
  )
}

/**
 * Die Tickets, die der Wächter jetzt startet, vorn zuerst: abholbare, die er
 * nicht ausnimmt, bis die Gleichzeitigkeit erreicht ist (Q8). Keine, wenn er
 * aus ist (Q20), angehalten hat (Q14) oder keine Auslöserspalte gilt. Was
 * nichts zu holen hat, startet nichts: kein Modellaufruf (Q28).
 */
export function ticketsToStart(facts: WatchFacts): string[] {
  const { queue, config, memory } = facts
  if (queue.waitingReview || !config.on || memory.paused || queue.trigger.kind === 'none') return []
  const free = clamp(config.concurrency) - occupiedSlots(facts)
  if (free <= 0) return []
  const skip = excluded(facts)
  return queue.pickable
    .map(({ ticket }) => ticket.path)
    .filter((path) => !skip.has(path))
    .slice(0, free)
}

/** Steht das Ticket in der Liste? Wahlweise nur mit diesem Grund. */
const has = (
  list: readonly { ticket: { path: string }; reason?: HoldReason | undefined }[],
  ticket: string,
  reason?: HoldReason
): boolean => list.some((entry) => entry.ticket.path === ticket && (reason === undefined || entry.reason === reason))

/** Hält die Warteschlange das Ticket in der Auslöserspalte wegen einer lebenden Session (`live`), auch außerhalb der Auswahl? */
const heldLive = (queue: AutopilotQueue, ticket: string): boolean =>
  has(queue.held, ticket, 'live') || has(queue.unpicked, ticket, 'live')

/** Ob die Warteschlange das Ticket mit lebender Session sieht: beansprucht oder zurückgehalten wegen `live` (Q57). */
const isLive = (queue: AutopilotQueue, ticket: string): boolean => has(queue.claimed, ticket) || heldLive(queue, ticket)

/** Die abholbaren Tickets, ausgewählt oder nicht (Q57): `pickable` und `unpicked` ohne Grund. */
const pickableAnyScope = (queue: AutopilotQueue) => [
  ...queue.pickable,
  ...queue.unpicked.filter(({ reason }) => reason === undefined)
]

/**
 * Die gelungenen Starts, die nicht abgelaufen sind und deren Session die
 * Liste noch nicht nennt (`sessions`) oder deren Ticket noch nicht beansprucht
 * oder hängengeblieben erscheint. Erst die gelistete Session beendet „gerade
 * gestartet“: Sieht das Board das Ticket schon beansprucht, bevor die Liste
 * die Session kennt, wäre der Lauf sonst *hängengeblieben* (`observedRuns`).
 * Es endet auch, wenn nichts mehr läuft, das den Platz oder das Ticket braucht:
 * Die Liste nannte die Session schon und nennt sie nicht mehr (`listed`), oder
 * Git bestätigt frisch, dass der Worktree des Tickets aufgeräumt ist (`gone`,
 * wie bei Fehlstarts, Q37), während die Liste die Session nicht nennt.
 */
export function stillSettling(
  settling: readonly SettlingStart[],
  queue: AutopilotQueue,
  now: number,
  {
    sessions = [],
    gone = []
  }: {
    sessions?: readonly (Pick<Session, 'id'> & Partial<Pick<Session, 'replaces'>>)[]
    gone?: readonly string[]
  } = {}
): SettlingStart[] {
  const find = sessionLookup(sessions)
  return settling.flatMap((start) => {
    const { ticket, sessionId, until } = start
    const listed = find(sessionId) !== undefined
    if (now >= until || (!listed && (start.listed || gone.includes(ticket)))) return []
    if (listed && (isLive(queue, ticket) || has(queue.stuck, ticket))) return []
    return [listed ? { ...start, listed: true as const } : start]
  })
}

/**
 * Die Tickets, deren Start einen Worktree hatte, die die Warteschlange aber
 * ohne Worktree abholbar sieht: Ist der Worktree aufgeräumt (Q37), oder melden
 * die Worktrees ihn nur noch nicht? Das klärt erst ein frisches
 * `git worktree list` (der Wächter, `gone` in `keptFailures` und `stillSettling`).
 * Gelungene Starts (`settling`) hatten immer einen Worktree.
 */
export function unlistedWorktrees(
  failures: readonly FailedStart[],
  queue: AutopilotQueue,
  settling: readonly SettlingStart[] = []
): string[] {
  const pickables = pickableAnyScope(queue)
  const started = [
    ...failures.filter((failed) => failed.worktree !== undefined).map(({ ticket }) => ticket),
    ...settling.map(({ ticket }) => ticket)
  ]
  return [...new Set(started)].filter((ticket) =>
    pickables.some((entry) => entry.ticket.path === ticket && entry.worktree === undefined)
  )
}

/**
 * Die gescheiterten Starts, die noch gelten. Einer fällt weg, wenn an seinem
 * Ticket eine Session lebt, wenn sein Worktree aufgeräumt ist und das Ticket
 * ohne Worktree abholbar wäre (Q37; `gone`: was ein frisches `git worktree
 * list` bestätigt, `unlistedWorktrees`), oder wenn das Ticket in keiner Liste
 * mehr steht (geschlossen, gelöscht, eingestellt). Nach `launched` oder
 * `link-failed` lebt seine eigene Session daneben: Er bleibt, solange das
 * Ticket in der Auslöserspalte steht, sonst startete es nach dem Ende der
 * Session still neu (Q13, Q76). Ein Feature außerhalb der Auswahl ändert daran
 * nichts (`unpicked`, Q57). `seenSince`: Starts, die nach dem Lesen der
 * Warteschlange scheiterten, sieht sie noch nicht; sie bleiben. `unreadable`:
 * Tickets, die sich gerade nicht lesen ließen; ihre bleiben auch.
 */
export function keptFailures(
  failures: readonly FailedStart[],
  queue: AutopilotQueue,
  {
    seenSince,
    unreadable = [],
    waiting = [],
    gone = []
  }: {
    seenSince: number
    unreadable?: readonly string[]
    waiting?: readonly WaitingWorktree[]
    gone?: readonly string[]
  }
): FailedStart[] {
  const listed = (ticket: string): boolean =>
    [queue.pickable, queue.held, queue.unpicked, queue.claimed, queue.stuck].some((list) => has(list, ticket))
  const cleaned = new Set(unlistedWorktrees(failures, queue).filter((ticket) => gone.includes(ticket)))
  return failures.filter((failed) => {
    if (failed.at >= seenSince || unreadable.includes(failed.ticket)) return true
    if (waiting.some(({ ticket }) => ticket === failed.ticket)) return true
    if (needsTicketCopy(failed)) return !cleaned.has(failed.ticket)
    if (failed.launched && heldLive(queue, failed.ticket)) return true
    return !isLive(queue, failed.ticket) && listed(failed.ticket) && !cleaned.has(failed.ticket)
  })
}

/**
 * Ein Fehlstart mit Worktree, bis die Warteschlange das Ticket mit diesem
 * Worktree sieht: Git meldet einen neuen Worktree erst mit dem nächsten Blick.
 * Bis dahin sähe das Ticket aus wie eines, dessen Worktree aufgeräumt ist (Q37),
 * und der Fehlstart fiele weg. Höchstens bis `until`.
 */
export interface WaitingWorktree {
  ticket: string
  until: number
}

/** Ob die Warteschlange das Ticket mit Worktree sieht. */
function withWorktree(queue: AutopilotQueue, ticket: string): boolean {
  return (
    pickableAnyScope(queue).some((entry) => entry.ticket.path === ticket && entry.worktree !== undefined) ||
    has(queue.claimed, ticket) ||
    has(queue.stuck, ticket)
  )
}

/** Die Fehlstarts, deren Worktree die Warteschlange noch nicht sieht und deren Frist nicht vorbei ist. */
export function stillWaiting(waiting: readonly WaitingWorktree[], queue: AutopilotQueue, now: number) {
  return waiting.filter(({ ticket, until }) => now < until && !withWorktree(queue, ticket))
}

/** Nur ein Fehler am Ticket selbst bindet den nächsten Versuch an den Hauptordner. */
export function needsTicketCopy(failed: FailedStart): boolean {
  return !!failed.copyPending || (failed.reason === 'ticket-copy-failed' && !!failed.affected?.includes(failed.ticket))
}

function pendingCopy(memory: AutopilotMemory, ticket: string, result: StartFailureFacts & { copyVerified?: true }) {
  if (result.copyVerified || result.launched) return {}
  const previous = memory.failures.find((failed) => failed.ticket === ticket)
  if (!previous || !needsTicketCopy(previous)) return {}
  return { copyPending: true as const, worktree: previous.worktree }
}

/**
 * Was der Wächter sich nach einem Start merkt. Gelungen: Der gescheiterte
 * Start des Tickets fällt weg; ein Start der Automatik setzt die Reihe zurück.
 * Gescheitert: Ursache, Zeit und Ausgabe am Ticket; ein Start der Automatik
 * zählt zur Reihe, nach `PAUSE_AFTER_FAILURES` hält der Wächter an (Q14).
 * `manual` („Erneut starten“): zählt nicht und hebt „angehalten“ nicht auf
 * (Q36). `no-window`: Kein Fenster der Umgebung ist offen; das ist kein
 * Fehlstart, der Wächter endet ohnehin.
 */
export function afterStart(
  memory: AutopilotMemory,
  ticket: string,
  result: UnattendedStartOutcome,
  { now, manual }: { now: number; manual: boolean }
): AutopilotMemory {
  const others = memory.failures.filter((failed) => failed.ticket !== ticket)
  if (!('reason' in result)) return { ...memory, streak: manual ? memory.streak : 0, failures: others }
  if (result.reason === 'no-window') return memory
  const failed: FailedStart = {
    ticket,
    reason: result.reason,
    at: now,
    ...pendingCopy(memory, ticket, result),
    ...failureFacts(result)
  }
  const streak = manual ? memory.streak : memory.streak + 1
  const pauses = !memory.paused && streak >= PAUSE_AFTER_FAILURES
  return {
    ...memory,
    streak,
    failures: [...others, failed],
    ...(pauses && { paused: { reason: 'start-failures', at: now } })
  }
}

/** „Fortsetzen“: Der Wächter holt wieder, die Reihe beginnt von vorn. Die gescheiterten Tickets bleiben. */
export function resumed(memory: AutopilotMemory): AutopilotMemory {
  return { streak: 0, failures: memory.failures }
}

/**
 * Warum „Erneut starten“ nichts startet, bevor es den Start versucht:
 * `starting`, wenn ein Start des Tickets läuft oder gerade gelang (die Session
 * ist noch nicht gelistet); `unknown`, solange die Session-Liste, die Worktrees
 * oder der Status einer Session im Worktree des Tickets unbekannt sind (Q75);
 * `worktree-missing`, wenn Git den Worktree des Tickets führt, sein Ordner aber
 * fehlt (Q77: kein zweiter Worktree); `working`, wenn im Worktree eine Session
 * *läuft* oder *braucht dich*. Neben einer freien startet es: Das Ticket ist
 * dann hängengeblieben (Q13, Q55).
 */
type RetryRefusal = 'starting' | 'unknown' | 'worktree-missing' | 'working'

/**
 * Wie „Erneut starten“ endet (Q36): die neue Session oder der Grund, warum
 * keine startete (`RetryRefusal` oder der Grund des Starts). Ursache, Zeit
 * und Ausgabe eines Fehlstarts stehen danach im Stand (`stuck`).
 */
export type RetryOutcome = { sessionId: SessionId } | { reason: UnattendedStartReason | RetryRefusal }

/** Die Gründe von `RetryOutcome`, für das Schema im Vertrag; `worktree-missing` ist auch ein Grund des Starts. */
export const RETRY_REASONS = [...UNATTENDED_START_REASONS, 'starting', 'unknown', 'working'] as const

/**
 * Ob „Erneut starten“ das Ticket jetzt nicht starten darf, und warum;
 * `undefined`: Es darf. `worktrees` und `sessions` fehlen, solange sie
 * unbekannt sind. Pfade plattformfest verglichen (`folderKey`).
 */
export function retryRefusal(
  ticket: string,
  {
    starting,
    settling,
    worktrees,
    sessions,
    platform
  }: Pick<WatchFacts, 'starting' | 'settling'> & {
    worktrees: readonly Pick<WorktreeView, 'path' | 'owner' | 'state' | 'since'>[] | undefined
    sessions: readonly (Parameters<typeof isWorkingSession>[0] & Pick<Session, 'worktree'>)[] | undefined
    platform: PathPlatform
  }
): RetryRefusal | undefined {
  if (starting.has(ticket) || settling.some((one) => one.ticket === ticket)) return 'starting'
  if (!worktrees || !sessions) return 'unknown'
  const location = ticketLocation(ticket)
  const worktree = location && ticketWorktreeAmong(worktrees, location)
  if (!worktree) return undefined
  if (worktree.state?.kind === 'missing') return 'worktree-missing'
  const key = folderKey(worktree.path, platform)
  const inside = sessions.filter(
    (session) => session.worktree !== undefined && folderKey(session.worktree, platform) === key
  )
  if (inside.some((session) => isLiveSession(session) && session.status === undefined)) return 'unknown'
  return inside.some(isWorkingSession) ? 'working' : undefined
}

/** Ein hängengebliebenes Ticket (Q13), mit dem gescheiterten Start, wenn es einen gibt (Q33). */
interface StuckEntry {
  syncProblem?: 'dirty' | 'diverged' | undefined
  ticket: string
  worktree?: string | undefined
  failed?: FailedStart | undefined
}

/**
 * Der Stand des Wächters für den Dialog „Autopilot“ (always-on-agents/08).
 * Tickets stehen als Pfad; Titel und Spalte hat die Oberfläche aus dem Board.
 * `known`: Der Wächter kennt Board, Worktrees und Status der Sessions; vorher
 * sind die Listen leer, und er startet nichts. `running`: die belegten Plätze
 * (Q8, Q32). `stuck`: hängengebliebene Tickets und solche, deren letzter Start
 * scheiterte (Q13, Q33). `pickable`: was er als Nächstes holt.
 * `selectionOffer`: Es gibt noch eine lokale Auswahl (alte Regel Q3); der
 * Dialog bietet einmal „Auswahl ins Repo übernehmen“ an (always-on-agents/20, Q109).
 */
export const SYNC_PROBLEMS = ['offline', 'diverged', 'dirty'] as const
export interface AutopilotState {
  remote?: RemoteTicket[] | undefined
  syncProblem?: (typeof SYNC_PROBLEMS)[number] | undefined
  waitingReview?: number | undefined
  runningHeadless?: boolean | undefined
  known: boolean
  on: boolean
  paused?: AutopilotPause | undefined
  concurrency: number
  running: number
  trigger: TriggerColumn | undefined
  starting: string[]
  pickable: { ticket: string; worktree?: string | undefined }[]
  held: { ticket: string; reason: HoldReason }[]
  claimed: { ticket: string; worktree: string }[]
  stuck: StuckEntry[]
  selectionOffer?: SelectionOffer | undefined
}

/** Der Stand, solange der Wächter Board, Worktrees oder Status noch nicht kennt. */
export function unknownState(
  config: AutopilotConfig,
  memory: AutopilotMemory,
  starting: ReadonlySet<string>
): AutopilotState {
  return {
    known: false,
    on: config.on,
    ...(memory.paused && { paused: memory.paused }),
    concurrency: config.concurrency,
    running: starting.size,
    trigger: undefined,
    starting: [...starting],
    pickable: [],
    held: [],
    claimed: [],
    stuck: memory.failures.map((failed) => ({
      ticket: failed.ticket,
      ...(failed.worktree !== undefined && { worktree: failed.worktree }),
      failed
    }))
  }
}

/** Der Stand des Wächters aus dem, was er weiß; siehe `AutopilotState`. */
export function watchState(facts: WatchFacts): AutopilotState {
  const { queue, config, memory, starting, settling } = facts
  const failedOf = (ticket: string) => memory.failures.find((failed) => failed.ticket === ticket)
  const skip = excluded(facts)
  // Was gerade startet oder gelang, ist nicht hängengeblieben: Seine Session ist nur noch nicht gelistet.
  const busy = new Set([...starting, ...settling.map(({ ticket }) => ticket)])
  const stuck: StuckEntry[] = [
    ...(queue.expired ?? []).map((ticket) => ({ ticket })),
    ...queue.stuck
      .filter(({ ticket }) => !busy.has(ticket.path))
      .map(({ ticket, worktree, syncProblem }) => {
        const failed = failedOf(ticket.path)
        return { ticket: ticket.path, worktree, ...(syncProblem && { syncProblem }), ...(failed && { failed }) }
      }),
    // Ein Fehlstart steht hier auch, wenn sein Feature nicht ausgewählt ist (Q57), und neben seiner eigenen
    // Session in der Auslöserspalte (`launched`, `link-failed`, Q76).
    ...[
      ...pickableAnyScope(queue),
      ...[...queue.held, ...queue.unpicked].filter(({ reason }) => reason === 'live')
    ].flatMap((entry) => {
      const failed = failedOf(entry.ticket.path)
      if (!failed || busy.has(entry.ticket.path)) return []
      const worktree = ('worktree' in entry ? entry.worktree : undefined) ?? failed.worktree
      return [{ ticket: entry.ticket.path, ...(worktree !== undefined && { worktree }), failed }]
    })
  ]
  // Gescheitert und blockiert steht unter „Blockiert“, auch außerhalb der Auswahl (Q61).
  const blockedFailures = queue.unpicked.filter(({ ticket, reason }) => reason === 'blocked' && failedOf(ticket.path))
  return {
    ...(queue.remote && { remote: queue.remote }),
    known: true,
    ...(queue.waitingReview && { waitingReview: queue.waitingReview }),
    on: config.on,
    ...(memory.paused && { paused: memory.paused }),
    concurrency: config.concurrency,
    running: occupiedSlots(facts),
    trigger: queue.trigger,
    starting: [...starting],
    pickable: queue.pickable
      .filter(({ ticket }) => !skip.has(ticket.path))
      .map(({ ticket, worktree }) => ({ ticket: ticket.path, ...(worktree !== undefined && { worktree }) })),
    held: [...queue.held, ...blockedFailures].map(({ ticket, reason }) => ({
      ticket: ticket.path,
      reason: reason ?? 'blocked'
    })),
    claimed: queue.claimed.map(({ ticket, worktree }) => ({ ticket: ticket.path, worktree })),
    stuck
  }
}
