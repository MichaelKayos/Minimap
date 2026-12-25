/**
 * Hält Läufe der Autopiloten mitten in der Arbeit an und setzt sie später ohne Klick in derselben Session fort
 * (workflows/84). Der Halt steht im Laufjournal (`shared/workflows/halt.ts`); nur was es nennt, wird geweckt.
 *
 * - Anhalten: Erst antwortet, was unterwegs ist (ein Start nennt dann seine Session, ein Befehl sein Ergebnis), ohne dass
 *   daraus Neues beginnt. Dann pausiert der Lauf und nennt seine Sessions im selben Prüfpunkt, und danach enden sie. Den
 *   Worktree fasst niemand an.
 *   Lässt sich gerade nicht sagen, ob eine Session noch läuft, bleibt der Halt bei `ending` und fragt mit Abstand wieder.
 * - Fortsetzen: Unmittelbar vor jedem Wecken steht `waking` im Journal. Endet die App dabei, ist ungewiss, ob die Session
 *   arbeitet: Der Lauf braucht dich, und nichts wird wiederholt. Erst wenn alle Sessions arbeiten, läuft der Lauf weiter.
 * - Ein Lauf und die Läufe, die er aufruft, halten zusammen an; jede Kennung daraus meint sie alle.
 */
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import type { Refused } from '../../../shared/file-problem'
import { haltedAt, haltOf, type HaltedSession, type HaltReason, type RunHalt } from '../../../shared/workflows/halt'
import type { HoldReason, WorkflowRun } from '../../../shared/workflows/journal'
import type { WindowConnection } from '../../ports/connection'
import type { createDispatch } from '../monitor/dispatch'
import type { createWorkflowRuns } from '../runs'
import { descendants, rootOf } from '../runs/family'
import type { FactSources } from '../triggers/facts-wait'
import { END_ATTEMPTS, type HaltSessions } from '../../ports/halt-sessions'
import { restingFamily, survey, type Survey } from './survey'

interface Parts extends Pick<FactSources, 'sessionActivity'> {
  environment: AbsolutePath
  runs: ReturnType<typeof createWorkflowRuns>
  delivery: Pick<ReturnType<typeof createDispatch>, 'accept' | 'drain' | 'settle' | 'underway'>
  sessions?: HaltSessions | undefined
  now: () => number
  /** Ob gerade eine Session starten kann: Das Fenster ist da, und die Anbieter sind geprüft. */
  usable: (page: WindowConnection | undefined) => boolean
  /** Holt nach, worauf der Lauf während des Halts nicht hören konnte. */
  catchUp: (page: WindowConnection | undefined) => Promise<void>
}

/**
 * Warum ein Lauf nicht angehalten ist. Bei `failed` ließ sich eine Session nicht beenden, und ihr Lauf braucht dich; bei
 * `failed` und `taken-over` kann ein Teil der Familie angehalten sein: Was noch zu wecken ist, sagt nur `list`.
 * `paused`: von Hand pausiert. `resting`: Er wartet nur auf einen Menschen.
 */
type HaltRefusal =
  | 'missing'
  | 'ended'
  | 'paused'
  | 'resting'
  | 'not-autopilot'
  | 'taken-over'
  | 'unsupported'
  | 'unavailable'
  | 'failed'
/** `halting`: Etwas ist noch unterwegs; der Takt hält an, sobald es geantwortet hat. Ein neuer Aufruf nennt den Stand. */
type HaltResult = { state: 'halted' | 'halting' } | Refused<HaltRefusal>
/** `later`: Der Halt bleibt, ein neuer Versuch ist sicher. `failed`: Der Lauf braucht dich und nennt den Grund. */
type ResumeResult = { state: 'resumed' } | Refused<'missing' | 'not-halted' | 'later' | 'failed'>
interface HaltedRun {
  runId: string
  reason: HaltReason
  /** Seit wann, in Millisekunden seit 1970. */
  at: number
  /** Die Sessions, die das Fortsetzen weckt, auch die der aufgerufenen Läufe. */
  sessions: SessionId[]
}

const ENDED: readonly string[] = ['completed', 'stopped', 'cancelled']
/** So oft liest das Anhalten neu, wenn sich der Lauf währenddessen bewegt; danach wartet es auf den Takt. */
const ATTEMPTS = 3
/** So lange wartet ein neuer Versuch, eine Session zu beenden oder zu wecken: Jeder fragt die CLI. */
const PATIENCE = 30_000
/** Bis hierhin wächst der Abstand, wenn eine Session wiederholt nicht starten darf. */
const LONGEST = 5 * 60_000

const statusOf = (run: WorkflowRun) => run.checkpoints.at(-1)?.state.status ?? 'completed'
/** Weder zu Ende noch pausiert: Nur solche Läufe hält ein Halt an, eine Pause von Hand bleibt eine. */
const goesOn = (run: WorkflowRun) => ![...ENDED, 'paused'].includes(statusOf(run))

export function createHalts(parts: Parts) {
  const { environment, runs, delivery, sessions, now } = parts
  /** Angefragt, aber noch nicht pausiert: Endet die App so, sind die Aufträge unterwegs ohnehin ungewiss. */
  const requested = new Map<string, HaltReason>()
  /** Je Lauf nacheinander; der Takt lässt aus, was gerade geschieht. */
  const queues = new Map<string, Promise<unknown>>()
  /** Je Familie, wie oft sie schon nicht zu wecken war und ab wann ein neuer Versuch lohnt. */
  const patience = new Map<string, Later>()
  /** Je Lauf dasselbe für das Beenden, solange ungewiss ist, ob seine Sessions noch laufen. */
  const doubts = new Map<string, Later>()

  function serially<T>(root: string, work: () => Promise<T>): Promise<T> {
    const next = (queues.get(root) ?? Promise.resolve()).then(work)
    const tail = next
      .catch(() => undefined)
      .then(() => {
        if (queues.get(root) === tail) queues.delete(root)
      })
    queues.set(root, tail)
    return next
  }

  function all(): WorkflowRun[] | undefined {
    const listed = runs.list()
    return 'reason' in listed ? undefined : listed.runs
  }

  function familyOf(root: string, list: WorkflowRun[]): WorkflowRun[] {
    return [...list.filter(({ runId }) => runId === root), ...descendants(root, list)]
  }

  /** Der Lauf, solange ihn der Halt noch pausiert; ein Mensch kann ihn inzwischen beendet haben. */
  function halted(runId: string): { run: WorkflowRun; halt: RunHalt } | undefined {
    const read = runs.get(runId)
    const halt = 'run' in read ? haltOf(read.run) : undefined
    return 'run' in read && halt ? { run: read.run, halt } : undefined
  }

  function write(runId: string, change: Partial<RunHalt>, page?: WindowConnection): boolean {
    const current = halted(runId)
    if (!current) return false
    const next = { ...current.halt, ...change }
    // Jeder Versuch ohne Ergebnis schriebe sonst zwei Prüfpunkte.
    if (next.phase === current.halt.phase && sameSessions(next, current.halt)) return true
    return !('reason' in delivery.accept(runs.halt(runId, current.run.checkpoints.length, next), page))
  }

  /** Der Lauf geht weiter; ab jetzt gelten seine Fristen wieder, verschoben um den Halt. */
  function release(runId: string, page?: WindowConnection): void {
    const run = halted(runId)?.run
    const last = run?.checkpoints.at(-1)
    if (last) delivery.accept(runs.apply({ kind: 'resume', runId, revision: last.state.revision }, last.sequence), page)
  }

  /** Der Lauf braucht dich: Die Aufträge dieser Sessions warten mit dem Grund auf einen Menschen. */
  function fail(runId: string, affected: HaltedSession[], reason: HoldReason, page?: WindowConnection): void {
    if (!halted(runId)) return
    release(runId, page)
    for (const { invocationId } of affected) {
      const read = runs.get(runId)
      if ('run' in read) delivery.accept(runs.needHuman(runId, read.run.checkpoints.length, invocationId, reason), page)
    }
  }

  /** Ob das Beenden dieses Laufs noch einmal versucht wird; nach `END_ATTEMPTS` nicht mehr. */
  function doubted(runId: string): boolean {
    const count = (doubts.get(runId)?.count ?? 0) + 1
    if (count < END_ATTEMPTS) doubts.set(runId, { count, until: now() + PATIENCE })
    else doubts.delete(runId)
    return count < END_ATTEMPTS
  }

  /** Beendet eine Session nach der anderen und hört auf, sobald eine scheitert; die übernommenen fehlen im Ergebnis. */
  async function endEach(list: HaltedSession[]) {
    const left: HaltedSession[] = []
    const unknown: HaltedSession[] = []
    for (const session of list) {
      const result = (await sessions?.end(session.sessionId).catch(() => undefined)) ?? 'unknown'
      if (result === 'failed') return { left, stuck: [...unknown, session], failed: true }
      if (result === 'ended') left.push(session)
      if (result === 'unknown') unknown.push(session)
    }
    return { left, stuck: unknown, failed: false }
  }

  /** Beendet die Sessions eines pausierten Laufs. */
  async function end(runId: string, page?: WindowConnection): Promise<Ended> {
    const current = halted(runId)
    if (current?.halt.phase !== 'ending') return 'halted'
    if (now() < (doubts.get(runId)?.until ?? 0)) return 'unknown'
    const { left, stuck, failed } = await endEach(current.halt.sessions)
    if (stuck.length && !failed && doubted(runId)) return 'unknown'
    doubts.delete(runId)
    if (stuck.length) {
      fail(runId, [...left, ...stuck], 'halt-failed', page)
      return 'failed'
    }
    // Der Nutzer war schneller: Sein Terminal bleibt, und ohne eigene Session geht der Lauf weiter.
    if (current.halt.sessions.length && !left.length) {
      release(runId, page)
      return 'taken-over'
    }
    write(runId, { phase: 'halted', sessions: left }, page)
    return 'halted'
  }

  async function endFamily(root: string, page?: WindowConnection): Promise<HaltResult> {
    const results = await Promise.all(familyOf(root, all() ?? []).map(({ runId }) => end(runId, page)))
    const problem = results.find((result) => result === 'failed' || result === 'taken-over')
    if (!problem) return { state: results.includes('unknown') ? 'halting' : 'halted' }
    // Hält keiner der übrigen mehr eine Session an, gibt es nichts zu wecken: Sie warten wie vor dem Halt.
    const rest = familyOf(root, all() ?? []).filter((run) => haltOf(run))
    if (!rest.some((run) => haltOf(run)?.sessions.length)) for (const { runId } of rest) release(runId, page)
    return { reason: problem }
  }

  function refusalOf(run: WorkflowRun | undefined): HaltRefusal | undefined {
    if (!run) return 'missing'
    const status = statusOf(run)
    if (ENDED.includes(status)) return 'ended'
    if (status === 'paused') return 'paused'
    return run.unattended ? undefined : 'not-autopilot'
  }

  function abandon(root: string, reason: HaltRefusal): HaltResult {
    requested.delete(root)
    for (const { runId } of familyOf(root, all() ?? [])) delivery.settle(runId)
    return { reason }
  }

  type Found = Extract<Survey, { sessions: unknown }>['sessions']

  /** Pausiert die Familie in einem Zug; `false`, wenn sie sich seit der Durchsicht bewegt hat. */
  function pause(root: string, reason: HaltReason, seen: string, found: Found, page?: WindowConnection): boolean {
    const list = all() ?? []
    const family = familyOf(root, list)
    if (standOf(family) !== seen || family.some((run) => delivery.underway(run, list))) return false
    for (const run of family) {
      const { runId, checkpoints } = run
      const next = { reason, phase: 'ending', sessions: found.get(runId) ?? [] } as const
      if (goesOn(run)) delivery.accept(runs.halt(runId, checkpoints.length, next), page)
      delivery.settle(runId)
    }
    return true
  }

  /** Vollzieht den angefragten Halt, sobald nichts mehr unterwegs ist. */
  async function advance(root: string, page?: WindowConnection): Promise<HaltResult> {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const result = await attemptHalt(root, page)
      if (result !== 'moved') return result
    }
    return { state: 'halting' }
  }

  /** Ein Versuch; `moved`: Die Familie bewegte sich während der Durchsicht, ein neuer lohnt sofort. */
  async function attemptHalt(root: string, page?: WindowConnection): Promise<HaltResult | 'moved'> {
    const reason = requested.get(root)
    const list = all()
    if (!list || !reason || !sessions) return abandon(root, 'unavailable')
    const family = familyOf(root, list)
    const refusal = refusalOf(family[0])
    if (refusal) return abandon(root, refusal)
    for (const { runId } of family) delivery.drain(runId)
    if (family.some((run) => delivery.underway(run, list))) return { state: 'halting' }
    const world = { environment, now, sessions, sessionActivity: parts.sessionActivity }
    const active = family.filter(goesOn)
    if (await restingFamily(world, active, list)) return abandon(root, 'resting')
    const found = await survey(world, active)
    if ('reason' in found) return abandon(root, found.reason)
    if (!pause(root, reason, standOf(family), found.sessions, page)) return 'moved'
    requested.delete(root)
    return endPaused(root, page)
  }

  /** Beendet die Sessions der eben pausierten Familie. */
  async function endPaused(root: string, page?: WindowConnection): Promise<HaltResult> {
    const paused = familyOf(root, all() ?? [])
    if (paused.length && !paused.some(goesOn)) return endFamily(root, page)
    // Das Journal nahm nicht jede Pause an: Noch ist keine Session beendet, also gilt der Halt nicht.
    for (const { runId } of paused) release(runId, page)
    return { reason: 'unavailable' }
  }

  async function halt(runId: string, reason: HaltReason, page?: WindowConnection): Promise<HaltResult> {
    const root = rootOf(runId, all() ?? [])
    return serially(root, async () => {
      const current = halted(root)
      if (current) return current.halt.phase === 'ending' ? endFamily(root, page) : { state: 'halted' }
      requested.set(root, reason)
      return advance(root, page)
    })
  }

  /** Weckt eine Session, die der Halt beendete; unmittelbar vor dem Start steht im Journal, dass es geschieht. */
  async function wake(runId: string, left: HaltedSession[], page?: WindowConnection): Promise<WakeStep> {
    const [session] = left
    if (!session || !sessions) return 'woken'
    const { sessionId } = session
    const standing = await sessions.look(environment, sessionId).catch(() => undefined)
    if (!standing) return 'later'
    if (standing !== 'ended') return 'session-in-use'
    let refused: WakeStep | undefined
    const begin = () => {
      if (!write(runId, { phase: 'waking', sessions: left }, page)) refused = halted(runId) ? 'later' : 'gone'
      return !refused
    }
    const step = await sessions.wake({ environment, runId, sessionId, begin }).catch(() => 'resume-uncertain' as const)
    return refused ?? step
  }

  async function resumeRun(runId: string, page?: WindowConnection): Promise<ResumeResult> {
    let left = halted(runId)?.halt.sessions ?? []
    while (left.length) {
      const step = await wake(runId, left, page)
      if (step === 'gone') return { state: 'resumed' }
      if (step === 'later') {
        write(runId, { phase: 'halted', sessions: left }, page)
        return { reason: 'later' }
      }
      if (step !== 'woken') {
        fail(runId, left, step, page)
        return { reason: 'failed' }
      }
      left = left.slice(1)
    }
    release(runId, page)
    return { state: 'resumed' }
  }

  /** Weckt Lauf für Lauf; was scheiterte, geht vor dem, was nur wartet. */
  async function resumeEach(family: WorkflowRun[], page?: WindowConnection): Promise<ResumeResult> {
    let result: ResumeResult = { state: 'resumed' }
    for (const { runId } of family) {
      const own = await resumeRun(runId, page)
      if ('reason' in own && !('reason' in result && result.reason === 'failed')) result = own
    }
    return result
  }

  /** Merkt sich, ab wann ein neuer Versuch lohnt: nach jedem vergeblichen doppelt so lange, bis `LONGEST`. */
  function postpone(root: string, result: ResumeResult): void {
    const count = (patience.get(root)?.count ?? 0) + 1
    if ('reason' in result && result.reason === 'later')
      patience.set(root, { count, until: now() + Math.min(PATIENCE * 2 ** (count - 1), LONGEST) })
    else patience.delete(root)
  }

  async function resumeFamily(root: string, page?: WindowConnection, byHand = false): Promise<ResumeResult> {
    if (requested.has(root)) {
      abandon(root, 'unavailable')
      return { state: 'resumed' }
    }
    const list = all()
    if (!list) return { reason: 'later' }
    const family = familyOf(root, list)
    if (!family.length) return { reason: 'missing' }
    if (!family.some((run) => haltOf(run))) return { reason: 'not-halted' }
    const waits = !byHand && now() < (patience.get(root)?.until ?? 0)
    if (waits || !parts.usable(page)) return { reason: 'later' }
    await settleLeftovers(root, page)
    // Ob diese Session endete, ist noch offen: Geweckt wäre sie vielleicht doppelt.
    if (familyOf(root, all() ?? []).some((run) => haltOf(run)?.phase === 'ending')) return { reason: 'later' }
    const result = await resumeEach(family, page)
    postpone(root, result)
    return result
  }

  /** `byHand`: Ein Mensch will es jetzt; er wartet keinen Abstand ab. */
  async function resume(runId: string, page?: WindowConnection, byHand = false): Promise<ResumeResult> {
    const root = rootOf(runId, all() ?? [])
    const result = await serially(root, () => resumeFamily(root, page, byHand))
    if ('state' in result) await parts.catchUp(page).catch(() => undefined)
    return result
  }

  /** Ob in der Familie des Laufs nichts mehr arbeitet: Sie wartet nur noch auf einen Menschen. */
  async function resting(runId: string): Promise<boolean> {
    const list = all()
    if (!list) return false
    const world = { environment, now, sessionActivity: parts.sessionActivity }
    return restingFamily(world, familyOf(runId, list).filter(goesOn), list)
  }

  /** Was ein Ende der App unterbrach: Beenden geht weiter, ein begonnenes Wecken ist ungewiss. */
  async function settleLeftovers(root: string, page?: WindowConnection): Promise<void> {
    for (const run of familyOf(root, all() ?? [])) {
      const halt = haltOf(run)
      if (halt?.phase === 'waking') fail(run.runId, halt.sessions, 'resume-uncertain', page)
    }
    if (familyOf(root, all() ?? []).some((run) => haltOf(run)?.phase === 'ending')) await endFamily(root, page)
  }

  /** Vollzieht im Takt, was auf Antworten wartet oder was ein Ende der App unterbrach; er weckt nie. */
  async function tick(page?: WindowConnection): Promise<void> {
    const list = all() ?? []
    const open = list.filter((run) => ['ending', 'waking'].includes(haltOf(run)?.phase ?? ''))
    const roots = new Set([...requested.keys(), ...open.map(({ runId }) => rootOf(runId, list))])
    await Promise.all(
      [...roots]
        .filter((root) => !queues.has(root))
        .map((root) =>
          serially(root, async () => {
            if (requested.has(root)) await advance(root, page)
            // Bis die Anbieter geprüft sind, sagt eine Abfrage nichts über die Session.
            else if (parts.usable(page)) await settleLeftovers(root, page)
          })
        )
    )
  }

  /** Die angehaltenen Läufe, je Familie der erste Aufrufer; was `resume` fortsetzt, und sonst nichts. */
  function list(): HaltedRun[] {
    const every = all() ?? []
    const found = new Map<string, HaltedRun>()
    for (const run of every) {
      const halt = haltOf(run)
      const at = haltedAt(run)
      if (!halt || at === undefined) continue
      const runId = rootOf(run.runId, every)
      const known = found.get(runId)
      const own = halt.sessions.map(({ sessionId }) => sessionId)
      found.set(runId, {
        runId,
        reason: halt.reason,
        at: Math.min(at, known?.at ?? at),
        sessions: [...(known?.sessions ?? []), ...own]
      })
    }
    return [...found.values()]
  }

  return { halt, resume, list, tick, resting }
}

/** Wie oft etwas schon nicht ging, und ab wann ein neuer Versuch lohnt. */
interface Later {
  readonly count: number
  readonly until: number
}
type Ended = 'halted' | 'taken-over' | 'failed' | 'unknown'
type WakeStep = Awaited<ReturnType<HaltSessions['wake']>> | 'gone'

const sameSessions = (a: RunHalt, b: RunHalt) =>
  a.sessions.length === b.sessions.length &&
  a.sessions.every(({ sessionId }, index) => sessionId === b.sessions[index]?.sessionId)

/** Der Stand der Familie: Bewegt sie sich während der Durchsicht, gilt diese nicht mehr. */
const standOf = (family: WorkflowRun[]) => family.map((run) => run.runId + ':' + String(run.checkpoints.length)).join()
