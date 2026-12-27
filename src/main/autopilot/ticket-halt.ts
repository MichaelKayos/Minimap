/**
 * Hält die Sessions des Ticket-Autopiloten für eine Fastlane an und setzt sie fort (workflows/89), innerhalb der Lesung wie
 * die Zeitgrenze (`time-limit.ts`): So sieht der Wächter danach schon den neuen Stand. Jede Lesung gleicht nur ab, was die
 * Fastlane jetzt sagt; kein Ereignis kann verloren gehen.
 *
 * Reihenfolge: Halt im Verlauf, Session beenden, später „wird geweckt“ im Verlauf, wecken. Endet die App dazwischen, holt
 * die nächste Lesung den Rest nach. Nur ein begonnenes Wecken wiederholt sie nie: Die Session könnte schon arbeiten.
 */
import { clockOf } from '../../shared/autopilot/run-clock'
import { changedRun, clockAt, ticketsInHalt, WAKE_MS } from '../../shared/autopilot/run-halt'
import { sameRun } from '../../shared/autopilot/run-limit'
import { reviewed, type AutopilotRun } from '../../shared/autopilot/runs'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { isAccountHold } from '../../shared/cli-calls/types'
import type { FailureKind } from '../../shared/failure'
import { isLiveSession, sessionLookup } from '../../shared/workflow/board'
import { END_ATTEMPTS, type HaltSessions, type WakeOutcome } from '../ports/halt-sessions'
import type { guardStore } from './guard-store'
import { heldSessions, type Look } from './start-selection'
import { laneTicketOf, type ticketLanes } from './ticket-lanes'
import type { AutopilotDependencies } from './watcher-dependencies'
import { waitsOf } from './watcher-read'

/** So lange wartet ein neuer Versuch: Jeder fragt die CLI. */
const PATIENCE = 30_000

type Deps = Pick<AutopilotDependencies, 'runs' | 'sessionsOf' | 'now'> & Parameters<typeof waitsOf>[0]
type Joined = NonNullable<ReturnType<ReturnType<typeof ticketLanes>['of']>>
type HeldRun = AutopilotRun & { sessionId: SessionId }
interface Context {
  root: AbsolutePath
  lane: Joined
  /** Zeigt noch ein Fenster den Ordner? Danach beginnt nichts Neues. */
  live(): boolean
}

/** Der Grund am hängengebliebenen Ticket. */
function failureOf(reason: Exclude<WakeOutcome, 'woken' | 'later'>): FailureKind {
  if (isAccountHold(reason) || reason === 'flag-locked' || reason === 'workspace-trust') return reason
  if (reason === 'resume-uncertain') return 'unclear-start'
  return reason === 'session-in-use' ? 'elsewhere' : 'cli-failed'
}

export function ticketHalts(
  deps: Deps,
  store: ReturnType<typeof guardStore>,
  lanes: Pick<ReturnType<typeof ticketLanes>, 'of'>,
  /** Das Konto braucht den Nutzer: Bis dahin wäre jedes Wecken vergeblich. */
  accountWaits: (root: AbsolutePath) => boolean
) {
  const { now, runs } = deps
  /** Wann ein Lauf wieder dran ist; `Infinity`: Diese Session lässt sich nicht anhalten. */
  const retry = new Map<string, number>()
  /** Wie oft beim Beenden schon ungewiss war, ob die Session noch läuft. */
  const doubts = new Map<string, number>()
  const keyOf = (root: string, { ticket, start }: AutopilotRun) => JSON.stringify([root, ticket, start])
  const retryAt = (root: string, run: AutopilotRun) => retry.get(keyOf(root, run)) ?? 0
  const wait = (root: string, run: AutopilotRun, ms = PATIENCE) => void retry.set(keyOf(root, run), now() + ms)

  /** Schreibt in den Verlauf; falsch, wenn es dort nicht ankam. */
  function change(root: AbsolutePath, run: AutopilotRun, values: Partial<AutopilotRun>): boolean {
    let found = false
    const failure = runs.update(root, (current) => {
      const next = changedRun(current, run, values)
      found = next !== current
      return next
    })
    return found && !failure
  }
  const phase = (name: 'ending' | 'halted' | 'waking' | 'woken') => ({ halt: { phase: name, at: now() } })
  const working = (run: AutopilotRun) => ({ clock: clockAt(run, now(), true) })
  const look = ({ root, lane }: Context, { sessionId }: HeldRun): ReturnType<HaltSessions['look']> =>
    lane.sessions.look(root, sessionId).catch(() => undefined)

  /** Unmittelbar vor dem Halt neu gelesen: Wartet sie inzwischen auf den Nutzer, bleibt sie stehen. */
  async function worksNow(root: AbsolutePath, { sessionId }: HeldRun): Promise<boolean> {
    const { deciding } = await waitsOf(deps, root)
    const sessions = await deps.sessionsOf(root, true)
    return !!sessions && !deciding.includes(sessionId) && sessionLookup(sessions)(sessionId)?.status === 'running'
  }

  async function halt(context: Context, run: HeldRun): Promise<void> {
    const { root, lane, live } = context
    if (!(await worksNow(root, run))) return
    const standing = await look(context, run)
    if (standing === 'taken-over') return void change(root, run, { takenOver: true })
    if (standing !== 'running') return wait(root, run, standing === 'unsupported' ? Infinity : PATIENCE)
    if (!live() || lane.lane.rests(laneTicketOf(run)) !== true) return
    if (change(root, run, { ...phase('ending'), clock: clockAt(run, now(), false) })) await end(context, run)
    else wait(root, run)
  }

  /** Beendet die Session; nach einem Neustart auch die eines begonnenen Halts. */
  async function end({ root, lane }: Context, run: HeldRun): Promise<void> {
    const outcome = await lane.sessions.end(run.sessionId).catch(() => 'unknown' as const)
    const key = keyOf(root, run)
    const count = (doubts.get(key) ?? 0) + 1
    if (outcome === 'unknown' && count < END_ATTEMPTS) {
      doubts.set(key, count)
      return wait(root, run)
    }
    doubts.delete(key)
    if (outcome === 'ended') return void change(root, run, phase('halted'))
    if (outcome !== 'taken-over') wait(root, run, Infinity)
    const goesOn = { halt: undefined, ...working(run) }
    change(root, run, { ...goesOn, ...(outcome === 'taken-over' && { takenOver: true }) })
  }

  async function wake(context: Context, run: HeldRun): Promise<void> {
    const { root, lane, live } = context
    const standing = await look(context, run)
    if (standing === undefined) return wait(root, run)
    if (standing !== 'ended') return void change(root, run, { halt: undefined, takenOver: true })
    if (!change(root, run, phase('waking'))) return wait(root, run)
    const stillWanted = () => live() && lane.lane.rests(laneTicketOf(run)) === false
    const outcome = await lane.sessions
      .wake({ environment: root, runId: run.ticket, sessionId: run.sessionId, begin: stillWanted })
      .catch(() => 'resume-uncertain' as const)
    if (outcome === 'later' || outcome === 'rate-limited') {
      wait(root, run)
      change(root, run, phase('halted'))
    } else if (outcome === 'woken') change(root, run, { ...phase('woken'), ...working(run) })
    // Vielleicht arbeitet sie doch: Erst nach `WAKE_MS` entscheidet die Liste.
    else if (outcome === 'resume-uncertain') change(root, run, { ...phase('woken'), failure: failureOf(outcome) })
    // Ohne Halt sieht der Wächter die beendete Session: hängengeblieben, mit diesem Grund.
    else change(root, run, { halt: undefined, failure: failureOf(outcome) })
  }

  /** Die App endete mitten im Wecken. */
  async function recover(context: Context, run: HeldRun): Promise<void> {
    const standing = await look(context, run)
    if (standing === undefined) return wait(context.root, run)
    const failure = standing === 'ended' ? { failure: failureOf('resume-uncertain') } : working(run)
    change(context.root, run, { ...phase('woken'), ...failure })
  }

  /** Der Nutzer öffnete die angehaltene Session selbst: Sie gehört ab jetzt ihm. */
  async function takenBack({ root }: Context, run: HeldRun): Promise<void> {
    const session = sessionLookup((await deps.sessionsOf(root, true)) ?? [])(run.sessionId)
    if (session && isLiveSession(session)) change(root, run, { halt: undefined, takenOver: true })
  }

  /** Ob der Lauf für eine Fastlane anhalten darf: von selbst gestartet, und seine Session arbeitet gerade. */
  function mayHalt(run: HeldRun, found: Look): boolean {
    if (run.manual || run.takenOver || run.result !== 'running' || !clockOf(run).working) return false
    if (found.snapshot.unreadable.includes(run.ticket)) return false
    const held = [...(found.deciding ?? []), ...heldSessions(found).map(({ sessionId }) => sessionId)]
    return !held.includes(run.sessionId) && sessionLookup(found.sessions)(run.sessionId)?.status === 'running'
  }

  /** Der nächste Schritt eines Laufs, dessen Halt nicht zu dem passt, was die Fastlane sagt. */
  function stepOf({ root, lane }: Context, run: HeldRun, found: Look) {
    const session = sessionLookup(found.sessions)(run.sessionId)
    const alive = !!session && isLiveSession(session)
    if (run.halt?.phase === 'halted' && alive) return takenBack
    if (run.halt?.phase === 'woken') return undefined
    const rests = lane.lane.rests(laneTicketOf(run))
    if (rests === undefined) return undefined
    if (run.halt?.phase === 'ending') return end
    if (run.halt?.phase === 'waking') return recover
    if (!run.halt) return rests && mayHalt(run, found) ? halt : undefined
    return !rests && !store.memory(root).limit && !accountWaits(root) ? wake : undefined
  }

  /** Zeigt die Liste eine geweckte Session, oder ist die Frist dafür vorbei, gilt wieder ihr Stand. */
  function settle(root: AbsolutePath, found: Look): void {
    const find = sessionLookup(found.sessions)
    for (const run of runs.runs(root)) {
      if (run.halt?.phase !== 'woken' || run.sessionId === undefined) continue
      const session = find(run.sessionId)
      if ((session && isLiveSession(session)) || now() >= run.halt.at + WAKE_MS) change(root, run, { halt: undefined })
    }
  }

  /** Die offenen Läufe mit Session, deren Ticket noch nicht fertig ist: Ein fertiger endet mit dieser Lesung. */
  function open(root: AbsolutePath, { snapshot, workflow }: Look): HeldRun[] {
    const done = new Set<string>(snapshot.tickets.filter((one) => reviewed(one, workflow)).map(({ path }) => path))
    return runs.runs(root).flatMap((run) => {
      const { sessionId, end: ended, ticket } = run
      return ended === undefined && sessionId !== undefined && !done.has(ticket) ? [{ ...run, sessionId }] : []
    })
  }

  async function takeSteps(context: Context, due: readonly HeldRun[], found: Look): Promise<void> {
    for (const one of due) {
      // Der Schritt davor dauerte: Der Lauf kann inzwischen zu Ende sein.
      const run = open(context.root, found).find((other) => sameRun(other, one))
      const step = run && stepOf(context, run, found)
      if (step && context.live()) await step(context, run)
    }
  }

  /** Macht die fälligen Schritte und liest danach die Sessions frisch; `undefined`: Es geschah nichts. */
  async function reconcile(context: Context, found: Look): Promise<Look['sessions'] | undefined> {
    const { root, lane, live } = context
    const due = open(root, found).filter((run) => now() >= retryAt(root, run) && stepOf(context, run, found))
    if (!due.length || !live()) return undefined
    if (!lane.usable()) {
      for (const run of due) wait(root, run)
      return undefined
    }
    if (!store.take(root)) return undefined
    await store
      .writing(root, () => takeSteps(context, due, found))
      .finally(() => {
        if (!store.config(root).on) store.releaseUnused(root)
      })
    return deps.sessionsOf(root, true).catch(() => undefined)
  }

  return {
    /** Gleicht die Läufe mit der Fastlane ab und gibt die Lesung zurück, nach einem Schritt mit frischen Sessions. */
    async follow(root: AbsolutePath, found: Look | undefined, live: () => boolean): Promise<Look | undefined> {
      if (!found || store.busy(root)) return found
      settle(root, found)
      const lane = lanes.of(root)
      const sessions = lane && (await reconcile({ root, lane, live }, found))
      return { ...found, halted: ticketsInHalt(runs.runs(root)), sessions: sessions ?? found.sessions }
    },
    /** Wann der Wächter wieder lesen muss, auch wenn sonst nichts meldet; dazu, wer eben fortgesetzt oder gleich gefragt ist. */
    deadlines: (root: AbsolutePath, found: Look): { until: number }[] => [
      ...heldSessions(found),
      ...runs.runs(root).flatMap((run) => {
        if (run.end !== undefined) return []
        const until = run.halt?.phase === 'woken' ? run.halt.at + WAKE_MS : retryAt(root, run)
        return until > now() && until < Infinity ? [{ until }] : []
      })
    ]
  }
}
