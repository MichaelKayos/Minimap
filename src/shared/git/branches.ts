/**
 * Lokale Branches und Branches auf `origin` für die Git-Leiste
 * (git-integration/11, I12, I18, I19, ADR 0022): reine Parser über die rohe
 * Ausgabe von `git for-each-ref`. Unlesbar heißt immer `undefined`, nie „keine“.
 */
import type { GitAnswer } from './git-availability'

/**
 * Format für `git for-each-ref` über `refs/heads`:
 * aktueller Branch (`*`), voller Refname, Upstream, Kurzform (`>`, `<`, `<>`, `=`),
 * Langform für die Zahlen, Commit-Zeit (Unix) und Worktree-Pfad.
 */
export const LOCAL_BRANCHES_FORMAT =
  '%(HEAD)%00%(refname)%00%(upstream:short)%00%(upstream:trackshort)%00%(upstream:track)%00%(committerdate:unix)%00%(worktreepath)'

/**
 * Format für `git for-each-ref` über `refs/remotes/origin`:
 * voller Refname, Ziel bei symbolischer Ref (`origin/HEAD`), Commit-Zeit, Autor, Betreff.
 */
export const REMOTE_BRANCHES_FORMAT =
  '%(refname)%00%(symref)%00%(committerdate:unix)%00%(authorname)%00%(subject)%00%(objectname)'

/** Ein lokaler Branch im Hauptordner oder in einem Worktree. */
export interface LocalBranch {
  name: string
  current: boolean
  upstream: string | null
  ahead: number
  behind: number
  /** Zeit des letzten Commits in Millisekunden. */
  time: number
  /** Name des Worktree-Ordners, wenn der Branch in einem anderen Worktree ausgecheckt ist (I12). */
  worktree: string | null
}

/** Ein Branch auf `origin` (Stand des letzten Fetch, I18). */
export interface RemoteBranchInfo {
  proof?: string
  tip?: string
  name: string
  /** Zeit des letzten Commits in Millisekunden. */
  time: number
  author: string
  subject: string
}

/** Lokale Branches und Branches auf `origin` zusammen. */
export interface BranchesInfo {
  manager?: { host: string; url: string }
  local: LocalBranch[]
  remote: RemoteBranchInfo[]
  /** Standard-Branch von `origin` aus `refs/remotes/origin/HEAD`, oder `null`. */
  defaultRemote: string | null
}

const HEADS_PREFIX = 'refs/heads/'
const LOCAL_FIELDS = 7
const REMOTE_FIELDS = 6
function remoteTip(tip?: string) {
  return tip && /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(tip) ? { tip } : {}
}
const SECONDS = /^\d+$/

/**
 * Voraus und zurück zum Upstream, unabhängig von der Sprache von `git`:
 * `%(upstream:trackshort)` kennt nur `>`, `<`, `<>` und `=`; die Zahlen
 * stehen in derselben Reihenfolge in `%(upstream:track)`.
 */
export function upstreamTrackOf(trackShort: string, track: string): { ahead: number; behind: number } {
  const numbers = track.match(/\d+/g)?.map(Number) ?? []
  if (trackShort === '>') return { ahead: numbers[0] ?? 0, behind: 0 }
  if (trackShort === '<') return { ahead: 0, behind: numbers[0] ?? 0 }
  if (trackShort === '<>') return { ahead: numbers[0] ?? 0, behind: numbers[1] ?? 0 }
  return { ahead: 0, behind: 0 }
}

/** Der letzte Ordnername eines Worktree-Pfads (Unix und Windows), oder `null`, wenn leer. */
export function worktreeNameOf(rawPath: string): string | null {
  const trimmed = rawPath.replace(/[\\/]+$/, '')
  if (!trimmed) return null
  const cut = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'))
  const name = cut < 0 ? trimmed : trimmed.slice(cut + 1)
  return name || null
}

/** Spaltet zeilenweise Ausgaben von `for-each-ref`; leere Zeilen fallen weg. */
function linesOf(stdout: string): string[] {
  return stdout.split(/\r?\n/).filter((line) => line !== '')
}

/** Liest `git for-each-ref --format=<LOCAL_BRANCHES_FORMAT> refs/heads`. */
export function localBranchesOf(run: GitAnswer): LocalBranch[] | undefined {
  if ('reason' in run || run.exitCode !== 0) return undefined
  const branches: LocalBranch[] = []
  for (const line of linesOf(run.stdout)) {
    const parts = line.split('\0')
    if (parts.length !== LOCAL_FIELDS) return undefined
    const [head = '', refname = '', upstream = '', trackShort = '', track = '', seconds = '', worktreePath = ''] = parts
    if (!refname.startsWith(HEADS_PREFIX) || !SECONDS.test(seconds)) return undefined
    const current = head === '*'
    const { ahead, behind } = upstreamTrackOf(trackShort, track)
    branches.push({
      name: refname.slice(HEADS_PREFIX.length),
      current,
      upstream: upstream || null,
      ahead,
      behind,
      time: Number(seconds) * 1000,
      // Im Hauptordner ausgecheckt (`*`) ist kein fremder Worktree.
      worktree: current ? null : worktreeNameOf(worktreePath)
    })
  }
  return branches
}

/** Liest `git for-each-ref --format=<REMOTE_BRANCHES_FORMAT> refs/remotes/origin`. */
export function remoteBranchesOf(
  run: GitAnswer,
  name = 'origin'
): { remote: RemoteBranchInfo[]; defaultRemote: string | null } | undefined {
  if ('reason' in run || run.exitCode !== 0) return undefined
  const prefix = 'refs/remotes/' + name + '/'
  const remote: RemoteBranchInfo[] = []
  let defaultRemote: string | null = null
  for (const line of linesOf(run.stdout)) {
    const parts = line.split('\0')
    if (![5, REMOTE_FIELDS].includes(parts.length)) return undefined
    const [refname = '', symref = '', seconds = '', author = '', subject = '', tip] = parts
    if (!refname.startsWith(prefix)) return undefined
    if (refname === prefix + 'HEAD') {
      if (symref.startsWith(prefix)) defaultRemote = symref.slice(prefix.length)
      continue
    }
    if (!SECONDS.test(seconds)) return undefined
    remote.push({
      name: refname.slice(prefix.length),
      ...remoteTip(tip),
      time: Number(seconds) * 1000,
      author,
      subject
    })
  }
  return { remote, defaultRemote }
}

/**
 * Der Hauptzweig eines Repositorys für `{{base}}` außerhalb eines Worktrees
 * (cli-aufrufe/36): der Standard-Branch von `origin`, sonst `main`, sonst
 * `master` unter den lokalen Branches; ohne sie leer.
 */
export function mainBranchOf(defaultRemote: string | null | undefined, local: readonly string[]): string {
  return defaultRemote || ['main', 'master'].find((name) => local.includes(name)) || ''
}
