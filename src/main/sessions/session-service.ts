import { firstTurns } from './first-turns'
import { starterCommands } from './starter-commands'
import type { StarterAccess } from '../ports/starter-access'
import { sessionControl, stopPrevious } from './session-control'
import type { WindowConnection } from '../ports/connection'
import type { PrepareTerminal } from '../ports/session-turns'
/** Ein Dienst je Profil. Nur er übersetzt Beobachtungen in Änderungen am Register (sessions/105). */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { Session, SessionStatus } from '../../shared/session'
import type { SessionEndReason } from '../../shared/sessions/session-record'
import { createSessionOwnership } from '../providers'
import type { ListedAgent } from '../ports/claude-cli'
import type { SessionRegister } from './session-register'
import type { SessionStart } from './session-start'

export interface SessionDecision {
  window: WindowConnection
  current(): boolean
  confirm(action: 'release' | 'stop' | 'force'): Promise<boolean>
}
export type SessionService = ReturnType<typeof createSessionService>
export type RunService = { commands: Pick<SessionService['commands'], 'run'> }
type Evidence = 'user' | 'provider' | 'harness' | 'process'
const rank = { user: 1, provider: 2, harness: 3, process: 4 }
const storage = { reason: 'storage' } as const

export function createSessionService(
  book: SessionRegister,
  sameWriter?: Parameters<typeof createSessionOwnership>[1],
  access?: StarterAccess
) {
  const { get, snapshot, subscribe } = book
  function registerBlocked(id: SessionId) {
    const row = get(id)
    return row?.lifecycle === 'unclear' && (!book.writable || book.processState(row) === 'unavailable')
  }
  const read = { get, snapshot, subscribe, registerBlocked }
  // Ein später Rückruf darf weder einen neuen Start noch ein stärkeres Ende überschreiben.
  const starts = new Map<SessionId, { generation: number; evidence: number }>()
  let generation = 0

  function newStart(id: SessionId) {
    const start = { generation: ++generation, evidence: 0 }
    starts.set(id, start)
    return start
  }
  function observe(id: SessionId) {
    const start = newStart(id)
    const current = () => starts.get(id) === start && !!get(id)
    return {
      ended(source: Evidence, reason: SessionEndReason) {
        if (current()) ended(id, source, reason)
      },
      uncertain() {
        if (current() && !start.evidence)
          book.change(id, { lifecycle: 'unclear', activity: 'unknown', reason: 'connection-lost' })
      },
      active: () => current() && !start.evidence
    }
  }

  function ended(id: SessionId, source: Evidence, reason: SessionEndReason) {
    const row = get(id)
    if (!row) return
    const start = starts.get(row.id) ?? newStart(row.id)
    if (rank[source] <= start.evidence) return
    start.evidence = rank[source]
    book.finish(row.id, reason)
  }

  const ownership = createSessionOwnership(
    {
      get,
      fenceFloor: book.fenceFloor,
      writerChanged: (id, patch) => book.markWriter(id, patch)
    },
    sameWriter
  )

  function commit(id?: SessionId): { ok: true } | { reason: 'storage' | 'busy' } {
    const saved = book.commit(id)
    if (saved === 'busy') return { reason: 'busy' } as const
    return saved ? ({ ok: true } as const) : storage
  }
  function begin(input: SessionStart) {
    if (!book.writable && 'reason' in commit()) return storage
    if (input.origin?.starter && !starters.mayStart(input)) return { reason: 'busy' } as const
    if (input.handle && get(input.handle)) return { reason: 'busy' } as const
    const row = book.start(input, { defer: true })
    const saved = commit(row.id)
    if ('reason' in saved) {
      book.discardStart(row.id)
      return saved
    }
    return { id: row.id, ...observe(row.id) }
  }
  const prepareTerminal: PrepareTerminal = (input) => {
    const { direct, request, starter, ...entry } = input
    const start = begin({
      ...entry,
      kind: 'terminal',
      own: true,
      holder: direct ? 'core' : 'external',
      origin: { source: 'app', ...starter, ...(request && { request, catalogStart: true }) }
    })
    if (!('id' in start)) return start
    const { id } = start
    let accepted = false
    return {
      id,
      accepted(attachId?: string) {
        accepted = true
        const row = get(id)
        if (attachId && row && start.active()) {
          book.change(id, { backend: { ...row.backend, attachId } })
          commit()
        }
      },
      confirm(handle: SessionId) {
        if (!start.active()) return false
        if (!direct && !bind(id, handle)) {
          start.uncertain()
          commit()
          return false
        }
        // Der Anbieter hat übernommen. Ein später Schreibfehler darf ihm die Werkzeuge nicht entziehen.
        if (!direct) commit()
        return true
      },
      failed(uncertain = false) {
        if (!start.active()) return
        if (!accepted && !uncertain && get(id)?.lifecycle === 'starting') remove(id)
        else {
          start.uncertain()
          commit()
        }
      }
    }
  }
  function bind(id: SessionId, handle: SessionId, activity: Exclude<SessionStatus, 'ended'> = 'running') {
    if (get(handle)?.id === id) return true
    if (!book.moved(id, handle, true)) return false
    book.change(id, { lifecycle: 'live', activity, reason: undefined })
    return true
  }
  /** Nur die kurze Startkennung verbindet eine verspätete Liste mit dem Auftrag. */
  function processes(
    agents: readonly ListedAgent[],
    valid?: (id: SessionId) => boolean,
    found?: ReadonlyMap<SessionId, { status?: SessionStatus | undefined }>
  ) {
    const pending = snapshot().records.filter(
      (row) =>
        row.kind === 'terminal' &&
        row.own &&
        row.holder === 'external' &&
        row.lifecycle !== 'ended' &&
        row.backend.handles.length === 1 &&
        row.backend.attachId &&
        valid?.(row.id) !== false
    )
    function uniquePending(agent: ListedAgent) {
      const matches =
        pending.length && agent.attachId && agents.filter((item) => item.attachId === agent.attachId).length === 1
          ? pending.filter(
              (row) => row.backend.attachId === agent.attachId && (!agent.cwd || row.place.cwd === agent.cwd)
            )
          : []
      return matches.length === 1 ? matches[0] : undefined
    }
    for (const agent of agents) {
      if (
        valid?.(agent.sessionId) === false ||
        agent.state === 'stopped' ||
        agent.state === 'failed' ||
        (found && !found.has(agent.sessionId))
      )
        continue
      const only = uniquePending(agent)
      const activity = found?.get(agent.sessionId)?.status
      if (only && activity !== 'ended' && get(only.id)?.backend.handles.length === 1)
        bind(only.id, agent.sessionId, activity)
      recordProcess(agent)
    }
  }

  function recordProcess(agent: ListedAgent) {
    const row = get(agent.sessionId)
    if (
      row?.kind === 'terminal' &&
      row.own &&
      row.holder === 'external' &&
      row.lifecycle !== 'ended' &&
      row.backend.handles.at(-1) === agent.sessionId &&
      typeof agent.pid === 'number' &&
      typeof agent.startedAt === 'number'
    )
      book.process(row.id, agent.pid, agent.startedAt)
  }

  function run(input: SessionStart) {
    const start = begin(input)
    if (!('id' in start)) return start
    const token = starts.get(start.id)
    book.change(start.id, { lifecycle: 'live', activity: 'running' })
    return (reason: SessionEndReason) => {
      start.ended('harness', reason)
      if (starts.get(start.id) === token && get(start.id)?.origin.singleTurn) starts.delete(start.id)
    }
  }

  function newStartForResume(id: SessionId) {
    const token = starts.get(id)
    if (token) {
      token.generation = ++generation
      token.evidence = 0
    }
  }
  function watchNative(id: SessionId) {
    const token = newStart(id)
    return {
      current: () => starts.get(id) === token,
      record(input: SessionStart, status: SessionStatus, unknown: boolean, settled: boolean) {
        if (starts.get(id) !== token || input.handle !== id) return
        native(input, status, unknown, settled)
      }
    }
  }
  function native(input: SessionStart, status: SessionStatus, unknown: boolean, settled: boolean) {
    const row = book.start(input, { confirmIdle: settled && status === 'free' })
    if (row.lifecycle === 'unclear') return
    // Nach einem Absturz kennt manchmal nur der Verlauf den abgerissenen Lauf.
    // Ohne bestätigtes Ende im Register ist ein fehlender Schreiber keine Freigabe.
    if (status === 'ended' && unknown) {
      if (row.writer || row.lifecycle !== 'ended')
        book.change(row.id, { lifecycle: 'unclear', activity: 'unknown', reason: 'connection-lost' })
    } else if (status === 'ended') ended(row.id, 'harness', 'closed')
    else {
      if (row.lifecycle === 'ended') newStartForResume(row.id)
      book.change(row.id, { lifecycle: 'live', reason: undefined })
      book.activity(row.id, status)
    }
  }

  /** Die Abfrage beginnt vor dem ersten await, auch wenn sie noch keine Kennungen kennt. */
  function listing() {
    const before = generation
    const sequence = book.sequence
    return (root: AbsolutePath, item: Session) => listed(root, item, sequence, before)
  }
  function listed(root: AbsolutePath, item: Session, sequence = Infinity, before = generation): Session {
    const row = get(item.id)
    const start = row && starts.get(row.id)
    if (row && (row.seq > sequence || (start && start.generation > before))) {
      const status = row.lifecycle === 'ended' ? 'ended' : row.activity === 'unknown' ? undefined : row.activity
      return {
        ...item,
        status,
        ...(row.origin.starter && { starter: row.origin.starter }),
        ...(row.lifecycle === 'unclear' && { unclear: true })
      }
    }
    return book.project(root, item, !!(start?.evidence && row?.own && row.lifecycle === 'ended'))
  }
  function terminal(entry: Parameters<SessionRegister['terminal']>[0]) {
    const process = book.terminal(entry)
    const row = entry.handle && get(entry.handle)
    const start = row && observe(row.id)
    function identified(pid: number) {
      if (start?.active() && row?.own) book.process(row.id, pid)
    }
    return {
      identified,
      live(pid?: number) {
        if (pid) identified(pid)
        if (!start || start.active()) process.live()
      },
      end(result: 'ended' | 'unknown') {
        if (start && result === 'ended') start.ended('process', 'exited')
        else if (!start || start.active()) process.end(result)
      }
    }
  }
  function background(...args: Parameters<SessionRegister['background']>) {
    const current = get(args[0])
    if (current?.lifecycle === 'live' && current.id !== args[0] && current.backend.attachId) return
    book.background(...args)
    const row = get(args[0])
    if (row) observe(row.id)
  }
  function catalog(id: SessionId, root: AbsolutePath, request?: string) {
    const row = get(id)
    if (row?.place.environment === root)
      book.change(id, { origin: { ...row.origin, catalogStart: true, ...(request && { request }) } })
  }
  function remove(id: SessionId) {
    starts.delete(get(id)?.id ?? id)
    return book.forget(id)
  }
  /** Eine Antwort gilt nur für den Stand und das Fenster, die die Frage ausgelöst haben. */
  function settle(id: SessionId, decision?: SessionDecision) {
    const row = get(id)
    if (!row || !(row.lifecycle === 'unclear' || (row.lifecycle === 'unreconciled' && row.own))) return 'clear' as const
    function resolve(confirmed: boolean) {
      if (!row || get(id) !== row || row.writer || ownership.occupied(id)) return 'busy' as const
      const state = book.processState(row)
      if (state === 'unavailable') return 'storage' as const
      if (state === 'running') return 'running' as const
      if (state === 'unknown' && !confirmed) return 'unclear' as const
      if (!book.settle(row, state === 'ended' ? 'exited' : 'closed')) return 'storage' as const
      const start = starts.get(row.id) ?? newStart(row.id)
      start.evidence = state === 'ended' ? rank.process : rank.user
      return 'clear' as const
    }
    const result = resolve(false)
    if (!decision || !decision.current() || decision.window.kind !== 'window') return result
    if (result === 'unclear')
      return decision
        .confirm('release')
        .then((yes) => resolve(yes && decision.current() && !decision.window.isClosed()))
    if (result !== 'running') return result
    const signal = book.previousTerminal(row)
    if (!signal) return result
    return stopPrevious(
      decision,
      () => get(id) === row && !ownership.occupied(id),
      signal,
      () => resolve(false)
    )
  }
  const starters = starterCommands({
    get,
    snapshot,
    access,
    settle,
    commit,
    markUnclear: (id) => book.change(id, { lifecycle: 'unclear', activity: 'unknown', reason: 'connection-lost' }),
    markWritten: (row) => book.change(row.id, { origin: { ...row.origin, userWritten: true } }),
    starterCurrent: book.starterCurrent
  })
  const commands = {
    markFirst: book.markFirst,
    ...firstTurns(snapshot, book.abandoned, remove, book.markFirst),
    permits: starters.permits,
    userWritten: starters.userWritten,
    ...sessionControl,
    settle,
    begin,
    run,
    remove,
    commit: () => commit(),
    prepareTerminal,
    rename: (id: SessionId, title: string) => book.change(id, { title })
  }
  const reports = {
    /** Der Anbieter hat denselben aktiven Thread wieder angebunden, kein neuer Start. */
    recovered(id: SessionId) {
      const row = get(id)
      if (row?.kind === 'native' && row.lifecycle === 'unclear' && !row.writer && !ownership.occupied(id))
        book.change(id, { lifecycle: 'live', reason: undefined })
    },
    terminal,
    background,
    processes,
    discovered(id: SessionId, handle: SessionId) {
      const row = get(id)
      if (row?.kind === 'terminal' && row.own && row.holder === 'core') book.moved(id, handle, true)
    },
    watchNative,
    catalog,
    listing,
    moved: (id: SessionId, next: SessionId) => book.moved(id, next),
    listed,
    stopping(id: SessionId) {
      const row = get(id)
      if (!row) return
      const token = starts.get(row.id) ?? newStart(row.id)
      const before = token.generation
      return () => {
        if (starts.get(row.id)?.generation !== before) return false
        if (row.kind === 'terminal' && row.holder === 'external' && !book.providerEnded(row)) {
          book.change(row.id, { lifecycle: 'unclear', activity: 'unknown', reason: 'connection-lost' })
          return false
        }
        ended(row.id, 'process', 'stopped')
        return true
      }
    },
    polling() {
      const before = generation
      const sequence = book.sequence
      return (id: SessionId) => {
        const row = get(id)
        return !row || (row.seq <= sequence && (starts.get(row.id)?.generation ?? 0) <= before)
      }
    },
    unlisted(id: SessionId) {
      const row = get(id)
      if (row?.backend.handles.at(-1) === id && row.holder === 'external' && book.providerEnded(row))
        ended(id, 'provider', 'exited')
    }
  }
  return { read, commands, reports, ownership }
}
