/**
 * Was die Oberfläche dem Hauptprozess über ihre Ansicht meldet (agenten-zugriff/05), ohne Vue: die Zahl je
 * Status im Raster, wogegen ein Diff vergleicht, und das Senden höchstens alle 250 ms.
 */
import type { DiffBase, SessionStatusWord } from '../../../shared/agent-api/view'
import type { GitDiffTarget } from '../../../shared/git/git-bar'
import type { WorktreeDiffTarget } from '../../../shared/git/worktree-diff'
import type { Session } from '../../../shared/session'

/** Höchstens so oft meldet ein Fenster seine Ansicht. */
const VIEW_REPORT_INTERVAL_MS = 250

/** Wie viele Sessions je Status das Raster zeigt; ohne Status zählt `unknown`. */
export function statusCounts(sessions: readonly Pick<Session, 'status'>[]): Partial<Record<SessionStatusWord, number>> {
  const counts: Partial<Record<SessionStatusWord, number>> = {}
  for (const { status } of sessions) {
    const word: SessionStatusWord = status ?? 'unknown'
    counts[word] = (counts[word] ?? 0) + 1
  }
  return counts
}

/** Wogegen der Diff der Git-Leiste vergleicht. */
export function gitDiffBase(target: Pick<GitDiffTarget, 'kind'>): DiffBase {
  if (target.kind === 'staged') return 'index'
  if (target.kind === 'commit' || target.kind === 'stash') return target.kind
  return 'worktree'
}

/** Wogegen der Diff aus der Ansicht eines Worktrees vergleicht. */
export function worktreeDiffBase(target: Pick<WorktreeDiffTarget, 'comparison'>): DiffBase {
  if (target.comparison.kind === 'branch') return 'branch'
  return target.comparison.kind === 'commit' ? 'commit' : 'worktree'
}

interface Timers {
  now(): number
  set(run: () => void, ms: number): unknown
  clear(timer: unknown): void
}

const realTimers: Timers = {
  now: () => Date.now(),
  set: (run, ms) => setTimeout(run, ms),
  clear: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>)
}

/**
 * Sendet höchstens alle `intervalMs`: der erste Stand sofort, danach der letzte am Ende der Frist.
 * Derselbe Stand wie zuletzt gesendet geht nicht noch einmal, außer mit `force` (etwa beim Fokus).
 */
export function throttledSender<T>(
  send: (value: T) => void,
  intervalMs = VIEW_REPORT_INTERVAL_MS,
  timers = realTimers
) {
  let lastAt = -Infinity
  let lastSent: string | undefined
  let pending: { value: T; force: boolean } | undefined
  let timer: unknown

  function flush(): void {
    timer = undefined
    const next = pending
    pending = undefined
    if (!next) return
    const key = JSON.stringify(next.value)
    if (!next.force && key === lastSent) return
    lastSent = key
    lastAt = timers.now()
    send(next.value)
  }

  return {
    push(value: T, force = false): void {
      pending = { value, force: force || pending?.force === true }
      if (timer !== undefined) return
      const wait = lastAt + intervalMs - timers.now()
      if (wait <= 0) flush()
      else timer = timers.set(flush, wait)
    },
    stop(): void {
      if (timer !== undefined) timers.clear(timer)
      timer = undefined
      pending = undefined
    }
  }
}
