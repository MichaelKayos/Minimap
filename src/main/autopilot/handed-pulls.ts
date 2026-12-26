/**
 * Übergebene Pull Requests abarbeiten (remote-control/24): Der Wächter ruft `look` nach jeder Lesung, solange er an
 * ist. Einer zur Zeit und je Ordner: beanspruchen, eigener Worktree, dann Ticket für Ticket eine Session, deren Commits
 * im selben Pull Request landen. Kommt der Agent nicht weiter, zeigt GitHub „braucht dich“, und der nächste ist dran.
 * Alles steht vor dem Handeln im Benutzerdatenordner, damit ein Neustart weder doppelt beansprucht noch doppelt startet.
 */
import type { HandedPull, HandedRun } from '../../shared/autopilot/handed-pull'
import { startSettingsOf, type AutopilotConfig } from '../../shared/autopilot/config'
import { limitMs } from '../../shared/autopilot/run-limit'
import { questionCount } from '../../shared/autopilot/check-red'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { folderKey, type PathPlatform } from '../../shared/path-containment'
import type { Session, StopSessionResult } from '../../shared/session'
import { sessionLookup } from '../../shared/workflow/board'
import type { Ticket } from '../../shared/workflow/model'
import type { AutopilotProfile } from '../ports/autopilot-profile'
import type { HandedPulls } from '../ports/handed-pulls'
import type { Logger } from '../ports/logger'
import { heldLaunch, type LaunchOutcome } from './folder-starts'
import type { TicketStartSettings } from './start-ticket'

/** So oft fragt der Rechner GitHub, und nur, solange der Autopilot an ist. */
const POLL_MS = 60_000
/** So lange darf eine Session ruhen, bevor ihr Ticket als beendet gilt: Ein Subagent kann noch arbeiten. */
const IDLE_MS = 3 * 60_000
/** So lange darf eine eben begonnene Session in der Liste fehlen. */
const APPEAR_MS = 2 * 60_000
/** Was sich hier nicht vorbereiten ließ, überlässt der Rechner so lange anderen. */
const LEAVE_MS = 60 * 60_000
const MAX_FAILURES = 3

export interface HandedPullDependencies {
  pulls: HandedPulls
  /** Ein neuer Worktree an diesem Commit. */
  worktree(root: AbsolutePath, base: string): Promise<AbsolutePath | undefined>
  /** Die Tickets des Pull Requests, in der Reihenfolge des Baus. */
  tickets(worktree: AbsolutePath, description: string): Promise<string[]>
  /** Das Ticket im Worktree und ob es gebaut ist; `undefined`, wenn es sich nicht lesen lässt. */
  ticket(
    root: AbsolutePath,
    worktree: AbsolutePath,
    path: string
  ): Promise<{ ticket: Ticket; built: boolean } | undefined>
}

type Store = Pick<AutopilotProfile['store'], 'handed' | 'saveHanded'>

interface WatcherParts {
  store: Store
  start(root: AbsolutePath, ticket: string, settings: TicketStartSettings): Promise<LaunchOutcome>
  stopSession(id: SessionId): Promise<StopSessionResult>
  now(): number
  later(ms: number, run: () => void): () => void
  platform: PathPlatform
  log: Pick<Logger, 'error'>
  /** Lässt den Wächter des Ordners neu lesen, wenn er noch an ist. */
  touch(root: AbsolutePath): void
}

/** Was der Wächter eben gelesen hat. */
interface HandedLook {
  config: AutopilotConfig
  sessions: readonly Session[]
  /** Ein Platz ist frei, und nichts hält den Autopiloten an. */
  free: boolean
  /** Gilt das noch? Unmittelbar vor jedem Anspruch und Start gefragt. */
  active(): boolean
  /** Das Konto ist an seinem Limit. */
  limited(): void
}

/** `true`: Es ging weiter, gleich noch einmal sehen. */
type Step = Promise<boolean>

function handedPulls(deps: HandedPullDependencies, parts: WatcherParts) {
  const { pulls } = deps
  const { store, now } = parts
  const busy = new Set<string>()
  const polled = new Map<string, number>()
  const wakes = new Map<string, () => void>()
  /** Bis wann ein Pull Request hier ruht: nach einem Fehlstart kurz, nach gescheiterter Vorbereitung lange. */
  const rests = new Map<string, number>()
  const keyOf = (root: string) => folderKey(root, parts.platform)
  const restKey = (root: string, number: number) => `${keyOf(root)}#${number}`
  const resting = (root: string, number: number) => now() < (rests.get(restKey(root, number)) ?? 0)

  /** Schreibt den Eintrag oder entfernt ihn. Misslingt das, geschieht danach nichts weiter. */
  function save(root: AbsolutePath, number: number, next: HandedPull | undefined): boolean {
    const list = store.handed(root)
    if (!list) return false
    const others = list.filter((one) => one.number !== number)
    return !store.saveHanded(root, next ? [...others, next] : others)
  }

  const close = (root: AbsolutePath, job: HandedPull, finished: boolean) => {
    const { run: _run, finished: _finished, ...rest } = job
    return save(root, job.number, { ...rest, phase: 'closing', ...(finished && { finished: true }) })
  }
  const ask = (root: AbsolutePath, { run: _run, ...job }: HandedPull) =>
    save(root, job.number, { ...job, phase: 'question' })

  /** Auf GitHub fehlt etwas von diesem Ticket: Nach der Antwort bringt es sein Agent dorthin. */
  const askAgain = (root: AbsolutePath, job: HandedPull, ticket: string) => ask(root, { ...job, again: ticket })

  /** Beendet, was im Worktree noch lebt; `false`, solange dort noch jemand schreiben könnte. */
  async function quiet({ sessions }: HandedLook, { worktree, run }: HandedPull): Promise<boolean> {
    const found = run?.sessionId && sessionLookup(sessions)(run.sessionId)
    const there = worktree ? living(sessions, worktree) : []
    const alive = new Set([...there, ...(found && found.status !== 'ended' ? [found] : [])].map(({ id }) => id))
    for (const id of alive) {
      const result = await parts.stopSession(id)
      if (!result.ok) return false
    }
    return true
  }
  const living = (sessions: readonly Session[], worktree: string) =>
    sessions.filter(
      (one) => one.status !== 'ended' && one.worktree !== undefined && keyOf(one.worktree) === keyOf(worktree)
    )

  /** Vom offenen Anspruch bis zum Worktree mit den Tickets. */
  async function prepare(root: AbsolutePath, job: HandedPull): Step {
    const { number } = job
    const claimed = await pulls.claim(root, number, job.claim)
    if (!claimed) return false
    if ('reason' in claimed) return save(root, number, undefined)
    const { branch, description } = claimed.value
    const base = await pulls.fetch(root, branch)
    const worktree = job.worktree ?? (base && (await deps.worktree(root, base)))
    const placed = { ...job, branch, ...(worktree && { worktree }) }
    if (worktree && !job.worktree && !save(root, number, placed)) return false
    const tickets = worktree ? await deps.tickets(worktree, description) : []
    if (tickets.length) return save(root, number, { ...placed, tickets, phase: 'working', failures: 0 })
    const failures = (job.failures ?? 0) + 1
    if (failures < MAX_FAILURES) return save(root, number, { ...placed, failures }) && false
    rests.set(restKey(root, number), now() + LEAVE_MS)
    return close(root, placed, false)
  }

  /** Ein Fehlstart: erst später noch einmal, nach dem dritten braucht es den Nutzer. */
  function failed(root: AbsolutePath, { run: _run, ...job }: HandedPull): boolean {
    const failures = (job.failures ?? 0) + 1
    if (failures >= MAX_FAILURES) return ask(root, job)
    rests.set(restKey(root, job.number), now() + POLL_MS)
    save(root, job.number, { ...job, failures })
    return false
  }

  /** Das nächste Ticket, das noch zu bauen ist; `unread`: Davor ließ sich eines nicht lesen. */
  async function nextTicket(root: AbsolutePath, worktree: AbsolutePath, { tickets = [], again }: HandedPull) {
    for (const path of tickets) {
      const read = await deps.ticket(root, worktree, path)
      if (!read) return 'unread'
      if (!read.built || path === again) return { path, asked: questionCount(read.ticket.comments) }
    }
    return undefined
  }

  async function startNext(root: AbsolutePath, job: HandedPull, look: HandedLook): Step {
    const { number, branch, worktree } = job
    if (!worktree || !branch) return close(root, job, false)
    const next = await nextTicket(root, worktree, job)
    if (next === 'unread') return ask(root, job)
    if (!next) return handBack(root, job, worktree, branch, job.tickets?.at(-1))
    if (!look.free || resting(root, number) || !look.active() || living(look.sessions, worktree).length) return false
    const run: HandedRun = { ticket: next.path, at: now(), asked: next.asked }
    if (!save(root, number, { ...job, run })) return false
    const result = await parts.start(root, next.path, {
      ...startSettingsOf(look.config),
      ...(!job.prepared && { prepare: true as const }),
      place: { worktree, branch, number }
    })
    return launched(root, job, run, result, look)
  }

  /** Was der Startversuch ergab. */
  function launched(root: AbsolutePath, job: HandedPull, run: HandedRun, result: LaunchOutcome, look: HandedLook) {
    // Ein Workflow oder ein eigener Lauf hält das Ticket: kein Fehlstart, später noch einmal.
    if (heldLaunch(result)) return save(root, job.number, job) && false
    if (result.sessionId !== undefined) {
      const begun = { ...run, sessionId: result.sessionId }
      return save(root, job.number, { ...job, prepared: true, failures: 0, run: begun })
    }
    // Lief der Start schon, taucht seine Session noch im Worktree auf.
    if ('launched' in result && result.launched) return false
    if ('failure' in result && result.failure === 'rate-limited') look.limited()
    return failed(root, job)
  }

  /** Alles gebaut: Erledigt ist die Übergabe erst, wenn es auch auf GitHub liegt. */
  async function handBack(
    root: AbsolutePath,
    job: HandedPull,
    worktree: AbsolutePath,
    branch: string,
    last?: string
  ): Step {
    const pushed = await pulls.pushed(worktree, branch)
    if (pushed === undefined) return false
    return pushed || last === undefined ? close(root, job, true) : askAgain(root, job, last)
  }

  /** Die Session ist fertig oder am Limit: Was sagt der Branch auf GitHub zum Ticket? */
  async function settle(root: AbsolutePath, job: HandedPull, run: HandedRun, look: HandedLook): Step {
    const { worktree, branch, number } = job
    if (!worktree || !branch || !(await quiet(look, job))) return false
    const pushed = await pulls.pushed(worktree, branch)
    if (pushed === undefined) return false
    const read = await deps.ticket(root, worktree, run.ticket)
    const asks = !read || questionCount(read.ticket.comments) > run.asked
    if (!pushed) return askAgain(root, job, run.ticket)
    if (asks || !read.built) return ask(root, job)
    const { run: _run, again: _again, ...rest } = job
    return save(root, number, rest)
  }

  /** Die Session arbeitet: Erst über dem Zeitlimit braucht es den Nutzer. */
  async function watchRunning(root: AbsolutePath, job: HandedPull, run: HandedRun, look: HandedLook): Step {
    if (now() - run.at >= limitMs(look.config)) return (await quiet(look, job)) && ask(root, job)
    if (run.idleSince !== undefined) save(root, job.number, { ...job, run: { ...run, idleSince: undefined } })
    return false
  }

  async function observe(root: AbsolutePath, job: HandedPull, run: HandedRun, look: HandedLook): Step {
    const find = sessionLookup(look.sessions)
    const session = run.sessionId ? find(run.sessionId) : living(look.sessions, job.worktree ?? '')[0]
    const keep = (next: HandedRun) => save(root, job.number, { ...job, run: next })
    if (session && !run.sessionId) return keep({ ...run, sessionId: session.id })
    if (!session) return now() - run.at < APPEAR_MS ? false : settle(root, job, run, look)
    if (session.status === 'ended') return settle(root, job, run, look)
    if (session.status === 'running') return watchRunning(root, job, run, look)
    if (run.idleSince === undefined) return keep({ ...run, idleSince: now() }) && false
    return now() - run.idleSince < IDLE_MS ? false : settle(root, job, run, look)
  }

  async function work(root: AbsolutePath, job: HandedPull, look: HandedLook, due: boolean): Step {
    if (due) {
      const state = await pulls.state(root, job.number)
      if (state === 'ended') return (await quiet(look, job)) && close(root, job, true)
    }
    if (job.shown !== 'running') {
      if (!(await pulls.show(root, job.number, 'running'))) return false
      return save(root, job.number, { ...job, shown: 'running' })
    }
    return job.run ? observe(root, job, job.run, look) : startNext(root, job, look)
  }

  /** Wartet auf den Nutzer. Nimmt jemand die Frage weg, geht es weiter, mit dem Stand, den er gepusht hat. */
  async function wait(root: AbsolutePath, job: HandedPull, due: boolean, free: boolean): Step {
    const { number, branch, worktree, shown: _shown, ...rest } = job
    if (job.shown !== 'question') {
      if (!(await pulls.show(root, number, 'question'))) return false
      return save(root, number, { ...job, shown: 'question' })
    }
    const state = due ? await pulls.state(root, number) : undefined
    if (state === 'ended') return close(root, job, true)
    if (state !== 'running' || !free || !branch || !worktree) return false
    // Ist er auseinandergelaufen, führt der Agent des nächsten Tickets beide Seiten zusammen; so sagt es sein Auftrag.
    if ((await pulls.advance(worktree, branch)) === undefined) return false
    return save(root, number, { ...rest, number, branch, worktree, phase: 'working', failures: 0 })
  }

  async function finish(root: AbsolutePath, { number, claim, finished }: HandedPull): Step {
    return (await pulls.release(root, number, claim, !!finished)) && save(root, number, undefined)
  }

  const isWorking = ({ phase }: HandedPull) => phase === 'claiming' || phase === 'working'

  function step(root: AbsolutePath, job: HandedPull, look: HandedLook, due: boolean, others: HandedPull[]): Step {
    if (job.phase === 'claiming') return prepare(root, job)
    if (job.phase === 'working') return work(root, job, look, due)
    if (job.phase === 'question') return wait(root, job, due, !others.some(isWorking))
    return finish(root, job)
  }

  /** Merkt sich den Anspruch, bevor er hinausgeht; `prepare` stellt ihn. */
  async function begin(root: AbsolutePath, look: HandedLook): Step {
    const waiting = await pulls.waiting(root)
    const known = store.handed(root)
    const number = waiting?.find((one) => !resting(root, one) && !known?.some((job) => job.number === one))
    if (number === undefined || !look.active()) return false
    return save(root, number, { number, claim: crypto.randomUUID(), phase: 'claiming' })
  }

  async function run(root: AbsolutePath, look: HandedLook): Step {
    const jobs = store.handed(root)
    if (!jobs) return false
    const key = keyOf(root)
    const due = now() - (polled.get(key) ?? -Infinity) >= POLL_MS
    if (due) polled.set(key, now())
    let moved = false
    for (const job of jobs) {
      if (!look.active()) return false
      const others = (store.handed(root) ?? []).filter(({ number }) => number !== job.number)
      if (await step(root, job, look, due, others)) moved = true
    }
    if (due && look.free && look.active() && !(store.handed(root) ?? []).some(isWorking))
      return (await begin(root, look)) || moved
    return moved
  }

  function wake(root: AbsolutePath): void {
    const key = keyOf(root)
    if (wakes.has(key)) return
    wakes.set(
      key,
      parts.later(POLL_MS, () => {
        wakes.delete(key)
        parts.touch(root)
      })
    )
  }

  return {
    /** Ein Schritt zur Zeit und je Ordner. Ist der Wächter aus oder zu, weckt nichts mehr. */
    async look(root: AbsolutePath, look: HandedLook): Promise<void> {
      const key = keyOf(root)
      if (busy.has(key)) return
      busy.add(key)
      let moved = false
      try {
        moved = await run(root, look)
      } catch (error) {
        parts.log.error('Übergebene Pull Requests', error)
      } finally {
        busy.delete(key)
        wake(root)
      }
      if (moved) parts.touch(root)
    },
    dispose(): void {
      for (const cancel of wakes.values()) cancel()
      wakes.clear()
    }
  }
}

type GuardedStore = Store &
  Pick<AutopilotProfile['store'], 'config' | 'memory'> & {
    writing<T>(root: AbsolutePath, work: () => Promise<T>): Promise<T>
    reached(root: AbsolutePath): void
  }

/** Am Wächter: nur solange er an ist und nichts ihn anhält, und unter seiner Sperre gegen andere Prozesse. */
export function handedWatch(deps: HandedPullDependencies, parts: WatcherParts & { store: GuardedStore }) {
  const { store } = parts
  const work = handedPulls(deps, parts)
  return {
    ...work,
    /** `open`: Zeigt noch ein Fenster den Ordner? */
    /** Ob ein übergebener Pull Request das Ticket baut: Dann beginnt es nicht auch aus dem Ordner. */
    holds: (root: AbsolutePath, ticket: string): boolean =>
      !!store.handed(root)?.some(({ tickets }) => tickets?.includes(ticket)),
    look(root: AbsolutePath, { open, ...found }: Omit<HandedLook, 'active' | 'limited'> & { open(): boolean }): void {
      const active = () => {
        const { paused, limit } = store.memory(root)
        return open() && store.config(root).on && !paused && !limit
      }
      if (!found.config.on) return
      void store.writing(root, () => work.look(root, { ...found, active, limited: () => store.reached(root) }))
    }
  }
}
