import type { ContainedJob } from './job-object'

const EXIT_LIMIT_MS = 250
const CHECK_CODE_MS = 5
const CHECK_JOBS_MS = 5000

/** Eine geschlossene Leitung reicht nicht als Prozessnachweis (terminal/72).
 * Nur bei fehlendem Code prüfen wir kurz denselben Agenten. Den Code so
 * früh melden, dass das erste ruhige Bild nicht erst die Fehlerausgabe zeigt.
 */
export function resolveExitCode(
  initial: number | undefined,
  read: (() => number | undefined) | undefined,
  done: (code: number | undefined) => void
) {
  if (initial !== undefined || !read) return done(Number.isInteger(initial) ? initial : undefined)
  let next: ReturnType<typeof setTimeout>
  const limit = setTimeout(() => {
    clearTimeout(next)
    check(true)
  }, EXIT_LIMIT_MS)
  const check = (last = false) => {
    const code = read()
    if (!last && !Number.isInteger(code)) {
      next = setTimeout(check, CHECK_CODE_MS)
      return
    }
    clearTimeout(limit)
    done(Number.isInteger(code) ? code : undefined)
  }
  check()
}

interface Tree {
  job: ContainedJob
  stopped: boolean
  manual?: boolean
  onEmpty?: () => void
  timer?: ReturnType<typeof setTimeout>
}

/** Bei einem Abfragefehler ist nicht bekannt, ob der Job leer ist. */
function empty(job: ContainedJob): boolean {
  try {
    return job.processes()?.length === 0
  } catch {
    return false
  }
}

/** Nur Jobs behalten, keine PTY, PID oder Ausgabe. Die Nummer des Terminals
 * gehört ausschließlich zu diesem Helfer und wird nicht erneut vergeben.
 */
export function terminalJobs(killAfterMs: number) {
  const jobs = new Map<number, Tree>()
  const uncertain = new Set<number>()
  let timer: ReturnType<typeof setTimeout> | undefined

  function finish(id: number, tree: Tree, mode: 'release' | 'terminate') {
    if (!jobs.delete(id)) return
    uncertain.delete(id)
    if (!uncertain.size) clearTimeout(timer)
    clearTimeout(tree.timer)
    tree.job[mode]()
    tree.onEmpty?.()
  }

  // Ohne Prozessnachweis bleibt nur ein noch belegter oder nicht lesbarer Job
  // für das Beenden erreichbar. Alle diese Jobs teilen sich eine Nachprüfung.
  function interval() {
    return [...uncertain].some((id) => jobs.get(id)?.manual) ? EXIT_LIMIT_MS : CHECK_JOBS_MS
  }
  function collect() {
    for (const id of uncertain) {
      const tree = jobs.get(id)
      if (tree && empty(tree.job)) finish(id, tree, 'release')
    }
    if (uncertain.size) timer = setTimeout(collect, interval())
  }

  return {
    add(id: number, job: ContainedJob) {
      jobs.set(id, { job, stopped: false })
    },
    get: (id: number) => jobs.get(id),
    waitForChildren(id: number, done: () => void) {
      const tree = jobs.get(id)
      if (!tree?.manual || empty(tree.job)) return done()
      tree.onEmpty = done
      uncertain.add(id)
      clearTimeout(timer)
      timer = setTimeout(collect, interval())
    },
    finished(id: number, code: number | undefined) {
      const tree = jobs.get(id)
      if (!tree || tree.stopped) return
      if (code !== undefined || empty(tree.job)) return finish(id, tree, 'release')
      uncertain.add(id)
      if (uncertain.size === 1) timer = setTimeout(collect, CHECK_JOBS_MS)
    },
    stop(id: number, kind: 'kill' | 'force') {
      const tree = jobs.get(id)
      if (!tree) return
      if (tree.manual && kind === 'force') return tree.job.signal?.()
      tree.stopped = true
      if (kind === 'force') return finish(id, tree, 'terminate')
      tree.timer ??= setTimeout(() => finish(id, tree, 'terminate'), killAfterMs)
    },
    shutdown() {
      for (const [id, tree] of jobs) finish(id, tree, 'terminate')
    }
  }
}
