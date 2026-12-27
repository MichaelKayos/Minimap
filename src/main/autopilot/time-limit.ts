/**
 * Die Zeitgrenze der Läufe (laufgrenzen/05): stoppt innerhalb der Lesung einen
 * Lauf auf *läuft*, der länger als die eingestellte Zeit gearbeitet hat, und
 * schreibt *an Grenze gestoppt* in den Verlauf, bevor der Wächter entscheidet;
 * sonst sähe er die beendete Session und schriebe *hängengeblieben*. Ein Lauf auf
 * *braucht dich*, vor einer Entscheidung oder mit einer Rückfrage wartet schon mit einem Wort und
 * bleibt; seine Uhr steht. Das gilt auch ausgeschaltet, solange ein Fenster den
 * Ordner zeigt. Wer von außen mit `claude attach` zusieht, wird in v1 nicht
 * erkannt. Die Regeln stehen rein in `src/shared/autopilot/run-limit.ts` und
 * `run-clock.ts`.
 */
import { clockedRuns } from '../../shared/autopilot/run-clock'
import { limitMinutes, limitMs, overLimit, sameRun, type RunLimitMemory } from '../../shared/autopilot/run-limit'
import { limitStopped, observedRuns, type AutopilotRun } from '../../shared/autopilot/runs'
import { afterLimitStop, type AutopilotMemory } from '../../shared/autopilot/watch'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { failureOf, type FailureKind } from '../../shared/failure'
import { sessionLookup } from '../../shared/workflow/board'
import type { guardStore } from './guard-store'
import type { Look } from './start-selection'
import type { AutopilotDependencies } from './watcher-dependencies'
import { waitsOf } from './watcher-read'

/** Ein Lauf über der Grenze mit der Session, die ihn gerade ausführt (nach `/bg` unter neuer ID). */
interface Overdue {
  run: AutopilotRun
  sessionId: SessionId
}

type Deps = Pick<
  AutopilotDependencies,
  'runs' | 'stopSession' | 'noteLimit' | 'sessionsOf' | 'boardOf' | 'now' | 'log'
> &
  Parameters<typeof waitsOf>[0]

/** Der Wächter, dessen Lesung die Grenze durchsetzt. */
interface Watching {
  /** Seit wann ein Fenster den Ordner zeigt, für die Uhren. */
  since: number
  /** Zeigt noch ein Fenster den Ordner? Danach stoppt diese Lesung nichts mehr. */
  live(): boolean
}

/** Das Gedächtnis ohne den begonnenen Stopp dieses Laufs. */
const withoutStop = (memory: AutopilotMemory, run: Pick<AutopilotRun, 'ticket' | 'start'>): AutopilotMemory => ({
  ...memory,
  stopping: memory.stopping?.filter((one) => !sameRun(one, run))
})

export function timeLimit(deps: Deps, store: ReturnType<typeof guardStore>) {
  const { log, now, runs } = deps

  /** Stellt die Uhren der offenen Läufe nach dieser Lesung. */
  function keepClocks(root: AbsolutePath, found: Look, watchedSince: number): void {
    const { sessions, seenSince, asking = [] } = found
    // Auch eine Rückfrage, die sich gerade nicht stellen ließ, hält die Uhr an (agent-inbox/13).
    const deciding = [...(found.deciding ?? []), ...asking.map(({ sessionId }) => sessionId)]
    const reading = { sessions, deciding, seenSince, watchedSince, limit: limitMs(store.config(root)), now: now() }
    runs.update(root, (current) => clockedRuns(current, reading))
  }

  /** Die Läufe, wie diese Lesung sie sieht: Prüfung, Frage und Check rot gehen der Grenze vor. */
  const observed = (root: AbsolutePath, found: Look) =>
    observedRuns(runs.runs(root), {
      ...found,
      tickets: found.snapshot.tickets,
      pending: found.snapshot.unreadable,
      stuck: [],
      now: now()
    })

  /** Die Läufe, die zu stoppen sind: Ihre Session arbeitet, und ihre Arbeitszeit ist an der Grenze. */
  function overdue(root: AbsolutePath, found: Look): Overdue[] {
    const config = store.config(root)
    const at = now()
    const failed = store.memory(root).stopFailures ?? []
    const find = sessionLookup(found.sessions)
    return observed(root, found).flatMap((run) => {
      if (run.end !== undefined || run.result !== 'running' || !run.clock?.working) return []
      if (!overLimit(run, config, at) || failed.some((one) => sameRun(one, run))) return []
      if (found.snapshot.unreadable.includes(run.ticket)) return []
      const session = run.sessionId === undefined ? undefined : find(run.sessionId)
      return session?.status === 'running' ? [{ run, sessionId: session.id }] : []
    })
  }

  /** Vergisst begonnene und gescheiterte Stopps, deren Lauf zu Ende ist. */
  function forgetEnded(root: AbsolutePath): void {
    const memory = store.memory(root)
    const open = runs.runs(root).filter(({ end }) => end === undefined)
    const isOpen = (one: Pick<AutopilotRun, 'ticket' | 'start'>) => open.some((run) => sameRun(run, one))
    const kept: RunLimitMemory = {
      stopping: memory.stopping?.filter(isOpen),
      stopFailures: memory.stopFailures?.filter(isOpen)
    }
    if (kept.stopping?.length === memory.stopping?.length && kept.stopFailures?.length === memory.stopFailures?.length)
      return
    store.saveMemory(root, { ...memory, ...kept })
  }

  /** `stopped`, `ended` (sie lief nicht mehr) oder warum der Stopp scheiterte. */
  async function stop(
    root: AbsolutePath,
    sessionId: SessionId
  ): Promise<'stopped' | 'ended' | { reason: FailureKind }> {
    try {
      const result = await deps.stopSession(sessionId)
      if (!result.ok) return { reason: result.failure.kind }
      if (result.stopped) return 'stopped'
      // Nichts beendet, und sie arbeitet weiter: Dieser Weg erreicht sie nicht, etwa bei einem anderen Anbieter.
      const session = (await deps.sessionsOf(root, true))?.find(({ id }) => id === sessionId)
      return session?.status === 'running' ? { reason: 'path-unsupported' } : 'ended'
    } catch (error) {
      log.error('Autopilot stoppt an der Zeitgrenze', error)
      return { reason: failureOf(error).kind }
    }
  }

  /** Eine Zeile, die sich nicht schreiben lässt, ändert am Grenzstopp nichts. */
  async function note({ ticket, worktree }: AutopilotRun, minutes: number): Promise<void> {
    if (worktree === undefined) return
    try {
      const { reason } = await deps.noteLimit(worktree, ticket, minutes)
      if (reason) log.error(`Autopilot vermerkt den Grenzstopp in ${ticket}`, reason)
    } catch (error) {
      log.error(`Autopilot vermerkt den Grenzstopp in ${ticket}`, error)
    }
  }

  /**
   * Schreibt den gelungenen Stopp: Verlauf, Reihe der Grenzstopps, Zeile im Ticket. Die Zeile nur, wer ihn in den
   * Verlauf schrieb: Lädt das Fenster während des Stopps neu, schließt die neue Lesung ihn womöglich schon ab.
   */
  async function record(root: AbsolutePath, run: AutopilotRun, minutes: number): Promise<void> {
    const at = now()
    let first = false
    runs.update(root, (current) => {
      const next = limitStopped(current, run, 'time', at)
      first = next !== current
      return next
    })
    store.saveMemory(root, afterLimitStop(withoutStop(store.memory(root), run), runs.runs(root), at))
    if (first) await note(run, minutes)
  }

  /**
   * Schließt Stopps ab, nach denen die App endete, bevor der Verlauf sie kannte: Ist die Session zu Ende, war es der
   * Grenzstopp. Arbeitet oder wartet sie noch, kam er nicht an und gilt als nicht begonnen. Ist ihr Status oder das
   * Ticket unbekannt, entscheidet eine spätere Lesung.
   */
  async function completeStops(root: AbsolutePath, found: Look): Promise<void> {
    const { stopping = [] } = store.memory(root)
    if (!stopping.length) return
    const find = sessionLookup(found.sessions)
    const open = runs.runs(root).filter(({ end }) => end === undefined)
    const seen = observed(root, found)
    for (const begun of stopping) {
      const run = open.find((one) => sameRun(one, begun))
      if (!run) continue
      const after = seen.find((one) => sameRun(one, begun))
      if (after?.result === 'stuck') await record(root, run, begun.minutes)
      else if (run.sessionId !== undefined && find(run.sessionId)?.status !== undefined)
        store.saveMemory(root, withoutStop(store.memory(root), begun))
    }
  }

  async function enforce(root: AbsolutePath, { run, sessionId }: Overdue): Promise<void> {
    const { ticket, start } = run
    const minutes = limitMinutes(store.config(root))
    const before = store.memory(root)
    // Vor dem Stopp gespeichert: Endet die App mittendrin, holt `completeStops` den Rest nach.
    store.saveMemory(root, { ...before, stopping: [...(before.stopping ?? []), { ticket, start, minutes }] })
    const outcome = await stop(root, sessionId)
    if (outcome === 'stopped') return record(root, run, minutes)
    const memory = withoutStop(store.memory(root), run)
    const failures = outcome === 'ended' ? [] : [{ ticket, start, reason: outcome.reason }]
    store.saveMemory(root, { ...memory, stopFailures: [...(memory.stopFailures ?? []), ...failures] })
  }

  /** Board, Entscheidungen und Rückfragen und zuletzt die Sessions neu gelesen, unmittelbar vor einem Stopp; `undefined`, wenn etwas unbekannt ist. */
  async function reread(root: AbsolutePath, found: Look): Promise<Look | undefined> {
    const seenSince = now()
    try {
      const snapshot = await deps.boardOf(root, found.workflow.root)
      const waits = await waitsOf(deps, root)
      const sessions = await deps.sessionsOf(root, true)
      return sessions && !snapshot.problem ? { ...found, snapshot, ...waits, sessions, seenSince } : undefined
    } catch (error) {
      log.error('Autopilot liest vor dem Stopp an der Zeitgrenze', error)
      return undefined
    }
  }

  /**
   * Stoppt die Läufe nacheinander, jeden nur, wenn er nach einer frischen Lesung noch arbeitet: Der Stopp davor dauert,
   * und inzwischen kann er fertig sein oder warten. Dann bleibt er für die nächste Lesung. Schloss das letzte Fenster,
   * stoppt er keinen mehr. Gibt den neuesten Stand zurück.
   */
  async function stopAll(root: AbsolutePath, found: Look, due: Overdue[], { since, live }: Watching): Promise<Look> {
    let current = found
    for (const { run } of due) {
      const fresh = await reread(root, current)
      if (!fresh || !live()) return current
      current = fresh
      keepClocks(root, current, since)
      const still = overdue(root, current).find((one) => sameRun(one.run, run))
      if (still) await enforce(root, still)
    }
    return current
  }

  /**
   * Setzt die Grenze durch und gibt die Lesung zurück, nach einem Stopp mit frisch gelesenen Sessions.
   */
  return async function enforceLimit(
    root: AbsolutePath,
    found: Look | undefined,
    watching: Watching
  ): Promise<Look | undefined> {
    // Hält ein anderer Prozess die Sperre, stoppt nur er.
    if (!found || store.busy(root)) return found
    keepClocks(root, found, watching.since)
    await completeStops(root, found)
    forgetEnded(root)
    const due = overdue(root, found)
    // Nach dem Schließen gäbe niemand die Sperre mehr frei.
    if (!due.length || !watching.live() || !store.take(root)) return found
    const current = await store
      .writing(root, () => stopAll(root, found, due, watching))
      .finally(() => {
        // Ausgeschaltet gilt die Sperre nur für den Stopp; ein laufender PR-Auftrag behält sie. Schloss das Fenster
        // inzwischen, gab `writing` sie an seinem Ende schon frei.
        if (!store.config(root).on) store.releaseUnused(root)
      })
    // Scheitert das Lesen hier, gilt die Liste von vorher; die nächste Lesung holt es nach.
    const sessions = await deps.sessionsOf(root, true).catch(() => undefined)
    return { ...current, sessions: sessions ?? current.sessions }
  }
}
