/**
 * Die Worktrees einer Umgebung (worktree-management/08, ADR 0016): je Fenster
 * einer Umgebung ein `poll`, wie die Statusleiste (ADR 0017). Je Blick ein
 * `git worktree list`; für jeden Worktree, in dem eine Session der Umgebung
 * arbeitet, dazu `git status` und, nur wenn sich ein Commit bewegt hat,
 * `git rev-list --count`. Ob es den Ordner eines Worktrees gibt, sagt ein Blick
 * aufs Dateisystem, nicht Git. Die Ordner der Worktrees hält das Objekt für die
 * Zuordnung der Sessions (`rootsOf`) bereit, sofort und ohne `git`.
 */
import { parseCheckoutStatus } from '../../shared/git/checkout-status'
import { gitAvailability } from '../../shared/git/git-availability'
import { commitCountOf, parseWorktreeList, type WorktreeEntry } from '../../shared/git/worktree-output'
import {
  linkedWorktrees,
  ownerOfBranch,
  worktreeRootOf,
  worktreeState,
  type WorktreeView
} from '../../shared/git/worktrees'
import type { PathPlatform } from '../../shared/path-containment'
import { git } from '../../shared/contract/git'
import { poll } from '../../shared/util/follow'
import { publish } from '../page/publish'
import { WindowPart, type ScopeOf } from '../page/window-scope'
import type { AppData } from '../ports/app-data'
import type { Disposable } from '../ports/disposable'
import type { GitCli } from '../ports/git-cli'
import type { GitFiles } from '../ports/git-files'
import type { Logger } from '../ports/logger'
import type { Page } from '../ports/page'
import { createWorktreeMemory, type WorktreeMemory } from './worktree-memory'

/**
 * Der Grundabstand: das nächste Nachsehen fünf Sekunden nach dem Ende des
 * vorigen; ohne Änderung nach fünf Sekunden alle zehn, nach dreißig alle
 * zwanzig (`poll`). Ruhiger als die Statusleiste (zwei Sekunden): Ein Blick
 * startet bis zu zwei `git` je Worktree mit Session.
 */
const CHECK_MS = 5_000

interface WorktreeSources {
  cli: GitCli
  files: GitFiles
  platform: PathPlatform
  /** Die Arbeitsordner der Sessions der Umgebung, samt denen in ihren Worktrees. */
  sessionCwdsOf(environmentPath: string): Promise<readonly string[]>
}

/** Die Zahl der Commits voraus, gemerkt je Worktree für ein Paar aus seinem und dem Commit der Basis. */
type AheadCache = Map<string, { key: string; ahead: number | null }>

/** Ein Blick: der Hauptordner und seine verknüpften Worktrees. `undefined`: Git sagte gerade nichts Lesbares. */
async function listOf(environmentPath: string, cli: GitCli, platform: PathPlatform) {
  const run = await cli.listWorktrees(environmentPath)
  if ('reason' in run || run.exitCode !== 0) return undefined
  const entries = parseWorktreeList(run.stdout)
  if (!entries) return undefined
  return { main: entries[0], linked: linkedWorktrees(entries, environmentPath, platform) ?? [] }
}

/** Einträge aus `git status` im Worktree; `null` bei einem Fehler, nie „keine“. */
async function changesIn(folder: string, cli: GitCli): Promise<number | null> {
  const run = await cli.status(folder)
  if ('reason' in run || run.exitCode !== 0) return null
  const counts = parseCheckoutStatus(run.stdout)
  return counts ? counts.changes + counts.conflicts : null
}

/**
 * Commits des Branches, die der Basis fehlen. Hat sich weder sein Commit noch
 * der der Basis bewegt (beide aus der Liste), gilt die letzte Zahl.
 */
async function aheadOf(
  environmentPath: string,
  entry: WorktreeEntry,
  base: { name: string | null; head: string | null },
  cli: GitCli,
  cache: AheadCache
): Promise<number | null> {
  if (!entry.branch || !base.name) return null
  const key = `${entry.branch}:${entry.head}:${base.name}:${base.head}`
  const known = cache.get(entry.path)
  if (known?.key === key && base.head) return known.ahead
  const ahead = commitCountOf(await cli.countCommits(environmentPath, base.name, entry.branch)) ?? null
  cache.set(entry.path, { key, ahead })
  return ahead
}

/**
 * Die Worktrees der Umgebung mit Besitzer und, wo eine Session darin arbeitet,
 * Zustand. `roots` erfährt die Ordner, bevor nach den Sessions gefragt wird:
 * So zählen schon die Sessions in Worktrees neben dem Ordner.
 */
async function readWorktrees(
  environmentPath: string,
  sources: WorktreeSources,
  memory: WorktreeMemory,
  cache: AheadCache,
  roots: (paths: string[]) => void
): Promise<WorktreeView[] | undefined> {
  const { cli, files, platform } = sources
  // Fehlt der Hauptordner, scheiterte `git` wie ein fehlendes Programm: vorher nachsehen.
  if ((await files.kind(environmentPath)) !== 'directory') {
    roots([])
    return []
  }
  const list = await listOf(environmentPath, cli, platform)
  if (!list) return undefined
  const paths = list.linked.map((entry) => entry.path)
  roots(paths)
  const cwds = paths.length ? await sources.sessionCwdsOf(environmentPath) : []
  const used = new Set(cwds.map((cwd) => worktreeRootOf(cwd, paths, platform)))
  return Promise.all(
    list.linked.map(async (entry): Promise<WorktreeView> => {
      const known = memory.recall(environmentPath, entry.path)
      const owner = ownerOfBranch(entry.branch) ?? known.owner ?? { kind: 'none' }
      const view = { path: entry.path, branch: entry.branch, owner }
      const folder = (await files.kind(entry.path)) === 'directory'
      if (folder && !used.has(entry.path)) return { ...view, state: null }
      const base = known.base ?? list.main?.branch ?? null
      const baseHead = base === list.main?.branch ? (list.main?.head ?? null) : null
      const changes = folder ? await changesIn(entry.path, cli) : null
      const ahead = folder ? await aheadOf(environmentPath, entry, { name: base, head: baseHead }, cli, cache) : null
      if (ahead !== null && ahead > 0) memory.rememberCommits(environmentPath, entry.path)
      const hadCommits = !!known.hadCommits || (ahead !== null && ahead > 0)
      return { ...view, state: worktreeState({ folder, changes, ahead, hadCommits }) }
    })
  )
}

const sameViews = (a: WorktreeView[], b: WorktreeView[]): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Taugt `git` für Worktrees in diesem Ordner? Fehlt der Ordner, startet kein `git`. */
async function usable(environmentPath: string, { cli, files }: Pick<WorktreeSources, 'cli' | 'files'>) {
  if ((await files.kind(environmentPath)) !== 'directory') return false
  const [version, head] = await Promise.all([cli.version(), cli.head(environmentPath)])
  return gitAvailability(version, head) === 'present'
}

interface WorktreeWatch {
  close(): void
}

/**
 * Meldet die Worktrees und danach jede Änderung. Ohne nutzbares Git einmal
 * eine leere Liste, dann nichts mehr. `roots` erfährt die Ordner bei jedem Blick.
 */
export function watchWorktrees(
  environmentPath: string,
  show: (worktrees: WorktreeView[]) => void,
  roots: (paths: string[]) => void,
  sources: WorktreeSources,
  memory: WorktreeMemory,
  checkMs = CHECK_MS
): WorktreeWatch {
  let closed = false
  let poller: ReturnType<typeof poll<WorktreeView[]>> | undefined
  const cache: AheadCache = new Map()
  const none = () => {
    if (closed) return
    roots([])
    show([])
  }
  void usable(environmentPath, sources).then((present) => {
    if (closed) return
    if (!present) return none()
    poller = poll<WorktreeView[]>({
      look: () => readWorktrees(environmentPath, sources, memory, cache, (paths) => !closed && roots(paths)),
      same: sameViews,
      async apply(worktrees, live) {
        if (live()) show(worktrees)
        return true
      },
      ms: checkMs,
      // Was fliegt, kommt beim nächsten Blick wieder; bis dahin gilt der letzte Stand.
      failed: () => undefined
    })
  }, none)
  return {
    close() {
      closed = true
      poller?.close()
    }
  }
}

/** Was `createWorktrees` von außen braucht. */
interface WorktreesParts extends WorktreeSources {
  appData: AppData
  log: Pick<Logger, 'error'>
  /** Die Ordner der Worktrees einer Umgebung haben sich geändert: Die Sessions neu zuordnen. */
  rootsChanged(): void
}

/** Je Fenster höchstens ein Beobachter; er endet mit dem Fenster und gibt seine Ordner frei. */
class WorktreesOfWindow implements Disposable {
  watch: WorktreeWatch | undefined
  release: (() => void) | undefined

  dispose(): void {
    this.watch?.close()
    this.watch = undefined
    this.release?.()
    this.release = undefined
  }
}

/**
 * Die Worktrees aller Fenster, einmal im Zusammenbau angelegt. Die Ordner der
 * Worktrees gelten, solange ein Fenster der Umgebung sie beobachtet; ohne
 * Fenster (etwa auf der Startseite) zählen nur Sessions im Ordner selbst.
 */
export function createWorktrees({ appData, log, rootsChanged, ...sources }: WorktreesParts) {
  const memory = createWorktreeMemory(appData, log)
  const windows = new WindowPart<WorktreesOfWindow>()
  /** Die Ordner je Beobachter; je Umgebung gelten die aller ihrer Fenster. */
  const watched = new Map<WorktreesOfWindow, { environmentPath: string; paths: string[] }>()

  function rootsOf(environmentPath: string): readonly string[] {
    const paths = [...watched.values()].flatMap((entry) =>
      entry.environmentPath === environmentPath ? entry.paths : []
    )
    return [...new Set(paths)]
  }

  function setRoots(owner: WorktreesOfWindow, environmentPath: string, paths: string[] | undefined): void {
    const before = rootsOf(environmentPath)
    if (paths) watched.set(owner, { environmentPath, paths })
    else watched.delete(owner)
    const after = rootsOf(environmentPath)
    if (before.length !== after.length || before.some((path, index) => path !== after[index])) rootsChanged()
  }

  /** Ab jetzt zeigt das Fenster die Worktrees der Umgebung. Sie kommen sofort, danach bei jeder Änderung. */
  function show(environmentPath: string, contents: Page, scopeOf: ScopeOf): void {
    const scope = scopeOf(contents)
    const owner = windows.of(scope, () => new WorktreesOfWindow())
    owner.dispose()
    // Eine Seite, die schon weg ist, bekommt keinen Beobachter mehr.
    if (!scope.alive) return
    owner.release = () => setRoots(owner, environmentPath, undefined)
    owner.watch = watchWorktrees(
      environmentPath,
      (worktrees) => publish(contents, git.worktrees, worktrees),
      (paths) => setRoots(owner, environmentPath, paths),
      sources,
      memory
    )
  }

  return { rootsOf, show }
}

/** Die Worktrees, wie `createWorktrees` sie anlegt. */
export type Worktrees = ReturnType<typeof createWorktrees>
