/**
 * Die Worktrees einer Umgebung (worktree-management/08, ADR 0016): je Fenster
 * einer Umgebung ein `poll`, wie die Statusleiste (ADR 0017). Je Blick ein
 * `git worktree list`; für jeden Worktree dazu `git status` und, nur wenn sich
 * ein Commit bewegt hat, `git rev-list --count` (der Reiter „Worktrees“ zeigt
 * den Zustand aller, worktree-management/09), beim Worktree eines Features
 * ebenso nur dann `git diff --name-only` für seine committeten Tickets (das
 * Board, worktree-management/12), höchstens `PARALLEL` zugleich. Ob es den
 * Ordner eines Worktrees gibt, sagt ein Blick aufs Dateisystem, nicht Git. Die Ordner der Worktrees hält das Objekt für die
 * Zuordnung der Sessions (`rootsOf`) bereit, sofort und ohne `git`.
 */
import { gitAvailability } from '../../shared/git/git-availability'
import type { WorktreeEntry } from '../../shared/git/worktree-output'
import { ownerOfBranch, type WorktreeOwner, type WorktreeSupport, type WorktreeView } from '../../shared/git/worktrees'
import type { ViewWithChanges } from '../../shared/workflow/worktree-tickets'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import { git } from '../../shared/contract/git'
import { poll } from '../../shared/util/follow'
import { publish } from '../page/publish'
import { WindowPart, type ScopeOf } from '../page/window-scope'
import type { AppData } from '../ports/app-data'
import type { Disposable } from '../ports/disposable'
import type { FileWatcher } from '../ports/file-watcher'
import type { GitCli } from '../ports/git-cli'
import type { WorktreeFiles } from '../ports/git-files'
import type { Logger } from '../ports/logger'
import type { Page } from '../ports/page'
import { createWorktreeMemory, type WorktreeMemory } from './worktree-memory'
import {
  committedIn,
  listOf,
  NOT_MAIN,
  behindOf,
  stateOf,
  type AheadCache,
  type CommittedCache,
  type StateInputs
} from './worktree-list'
import type { WorktreeRequest } from '../../shared/new-session'
import { createWorktree, worktreeForm, type NewWorktreeResult } from './new-worktree'
import { worktreeLocation } from '../../shared/git/new-worktree'
import { baseCheckedOut, isPruneCandidate } from '../../shared/git/worktree-cleanup'
import { agentWorktree } from './agent-worktree'
import { worktreeDetails, worktreeFileToOpen } from './worktree-details'
import { cleanUpPreview, removeEntries, removeEntriesPreview } from './worktree-cleanup'
import { createWorktreeRemoval } from './worktree-removal'
import { followReflog } from './worktree-triggers'

/**
 * Der Grundabstand: das nächste Nachsehen fünf Sekunden nach dem Ende des
 * vorigen; ohne Änderung nach fünf Sekunden alle zehn, nach dreißig alle
 * zwanzig (`poll`). Ruhiger als die Statusleiste (zwei Sekunden): Ein Blick
 * startet bis zu zwei `git` je Worktree mit Session, beim Worktree eines
 * Features nach einem neuen Commit drei.
 */
const CHECK_MS = 5_000

/** Taugt `git` nicht, sieht es so selten wieder nach, ob es inzwischen taugt (etwa nach `git init`). */
const RECHECK_MS = 60_000

/** So viele Worktrees sieht ein Blick zugleich an, je bis zu zwei `git` (drei nach einem Commit im Worktree eines Features). */
const PARALLEL = 4

interface WorktreeSources {
  cli: GitCli
  files: WorktreeFiles
  platform: PathPlatform
  log: Pick<Logger, 'error'>
  /** Die Uhr für „zuerst gesehen“; ohne Angabe die des Systems. */
  now?: () => number
  /**
   * Der Basisordner des Boards (worktree-management/12): Unter `<root>/<feature>/issues/`
   * sucht der Beobachter, was im Worktree eines Features committet ist. Ohne Angabe nichts.
   */
  rootOf?: (environmentPath: string) => Promise<string>
  /** Der Wächter über das Reflog (worktree-management/21): Bewegt sich ein `HEAD`, sieht er gleich nach. Ohne Angabe nur im Takt. */
  watcher?: FileWatcher
}

/** `each` für alle Einträge, höchstens `limit` zugleich; die Ergebnisse in der Reihenfolge der Einträge. */
async function mapLimited<T, R>(
  items: readonly T[],
  limit: number,
  each: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = []
  let next = 0
  async function worker(): Promise<void> {
    while (next < items.length) {
      const at = next++
      results[at] = await each(items[at]!, at)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

/**
 * Ein Blick: die Worktrees, wie die Seite sie bekommt, und je Worktree die
 * Pfade, die `git status` darin nennt, und die Tickets, die im Worktree eines
 * Features committet sind (für das Board, worktree-management/12; nicht für die Seite).
 */
interface WorktreeLook {
  views: WorktreeView[]
  changed: Record<string, readonly string[]>
  committed: Record<string, readonly string[]>
}

/** Was ein Blick vom vorigen kennt: die Zahl der Commits voraus, die Pfade aus `git status` und die committeten. */
interface LookMemo {
  cache: AheadCache
  committedCache: CommittedCache
  last: Readonly<Record<string, readonly string[]>>
}

/** Der Basisordner des Boards; ohne Angabe oder wenn das Lesen scheitert, `undefined`. */
async function boardRoot(environmentPath: string, sources: WorktreeSources): Promise<string | undefined> {
  try {
    return await sources.rootOf?.(environmentPath)
  } catch (error) {
    sources.log.error('worktrees.root', error)
    return undefined
  }
}

/**
 * Die Worktrees der Umgebung mit Besitzer, Basis, Zustand und wann Minimap sie
 * zuerst sah, dazu die Pfade aus `git status`; sagt Git dazu nichts Lesbares,
 * gelten die aus `last`. Beim Worktree eines Features dazu die Tickets seines
 * Features, die auf seinem Branch committet sind. `roots` erfährt die Ordner vor
 * den Blicken in die Worktrees.
 */
async function readWorktrees(
  environmentPath: string,
  sources: WorktreeSources,
  memory: WorktreeMemory,
  { cache, committedCache, last }: LookMemo,
  roots: (paths: string[]) => void
): Promise<WorktreeLook | typeof NOT_MAIN | undefined> {
  const { cli, files } = sources
  // Fehlt der Hauptordner, scheiterte `git` wie ein fehlendes Programm: vorher nachsehen.
  if ((await files.kind(environmentPath)) !== 'directory') {
    roots([])
    return { views: [], changed: {}, committed: {} }
  }
  const list = await listOf(environmentPath, sources)
  if (list === undefined || list === NOT_MAIN) return list
  const paths = list.linked.map((entry) => entry.path)
  roots(paths)
  memory.keepOnly(environmentPath, paths)
  for (const known of [cache, committedCache])
    for (const path of known.keys()) if (!paths.includes(path)) known.delete(path)
  const since = memory.seenSince(environmentPath, paths, (sources.now ?? Date.now)())
  const inputs: StateInputs = { environmentPath, main: list.main, cli, memory, cache }
  const changed: Record<string, readonly string[]> = {}
  const committed: Record<string, readonly string[]> = {}
  // Der Basisordner nur, wenn ein Worktree eines Features ihn braucht, und je Blick einmal.
  let root: Promise<string | undefined> | undefined
  const commits = {
    environmentPath,
    cli,
    cache: committedCache,
    root: () => (root ??= boardRoot(environmentPath, sources))
  }
  const views = await mapLimited(list.linked, PARALLEL, async (entry, at): Promise<WorktreeView> => {
    const known = memory.recall(environmentPath, entry.path, entry.branch)
    // Was Minimap beim Anlegen merkte, gilt vor dem Branch: Ein Zusatz wie in `minimap/board-2`
    // (worktree-management/04) liest sich sonst als Feature `board-2`.
    const owner = known.owner ?? ownerOfBranch(entry.branch) ?? { kind: 'none' }
    const folder = (await files.kind(entry.path)) === 'directory'
    const base = known.base ?? list.main?.branch ?? null
    const { state, changed: listed } = await stateOf(entry, folder, base, inputs)
    changed[entry.path] = listed ?? last[entry.path] ?? []
    const feature = await featureCommits(entry, { owner, folder, base }, commits)
    if (feature) committed[entry.path] = feature
    const view: WorktreeView = { path: entry.path, branch: entry.branch, base, owner, state, since: since[at]! }
    const behind = await behindOf(entry, base, state, inputs)
    return markLockedByOther(withHead(withOffBase(withBehind(view, behind), list.main), entry.head), {
      folder,
      locked: entry.locked,
      own: memory.isOwn(environmentPath, entry.path)
    })
  })
  return { views, changed, committed }
}

/** „Basis n neuer“ nur, wenn die Basis weitergelaufen ist (worktree-management/24). */
function withBehind(view: WorktreeView, behind: number | undefined): WorktreeView {
  if (behind) view.behind = behind
  return view
}

/** Steht der Hauptordner nicht auf der Basis, sagt die Sicht es; derselbe Maßstab wie die Prüfung beim Aufräumen (Q39, worktree-management/18). */
function withOffBase(view: WorktreeView, main: { branch: string | null } | undefined): WorktreeView {
  const mainBranch = main?.branch ?? null
  if (!baseCheckedOut(view.base, mainBranch)) view.offBase = { mainBranch }
  return view
}

/** Mit dem Commit erfährt die Seite auch ein `commit --amend`: Die Ansicht des Worktrees liest dann neu (worktree-management/16). */
function withHead(view: WorktreeView, head: string | null): WorktreeView {
  if (head) view.head = head
  return view
}

/** Fehlt der Ordner und sperrt ein anderer den Eintrag, lässt „Eintrag entfernen …“ ihn stehen: Die Sicht sagt es. */
function markLockedByOther(view: WorktreeView, entry: Parameters<typeof isPruneCandidate>[0]): WorktreeView {
  if (!entry.folder && !isPruneCandidate(entry)) view.lockedByOther = true
  return view
}

/**
 * Beim Worktree eines Features, dessen Ordner es gibt: die Tickets seines
 * Features, die auf seinem Branch committet sind, unter `<root>/<feature>/issues/`.
 * Sonst, und ohne Basisordner, nichts.
 */
async function featureCommits(
  entry: WorktreeEntry,
  { owner, folder, base }: { owner: WorktreeOwner; folder: boolean; base: string | null },
  using: {
    environmentPath: string
    cli: GitCli
    cache: CommittedCache
    root: () => Promise<string | undefined>
  }
): Promise<string[] | undefined> {
  if (owner.kind !== 'feature' || !folder) return undefined
  const root = await using.root()
  if (root === undefined) return undefined
  const issues = [root, owner.feature, 'issues', ''].join('/')
  return committedIn(using.environmentPath, entry, { base, folder: issues }, using.cli, using.cache)
}

const sameLooks = (a: WorktreeLook, b: WorktreeLook): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Taugt `git` für Worktrees in diesem Ordner? Fehlt der Ordner, startet kein `git`. */
async function usable(environmentPath: string, { cli, files }: Pick<WorktreeSources, 'cli' | 'files'>) {
  if ((await files.kind(environmentPath)) !== 'directory') return false
  const [version, head] = await Promise.all([cli.version(), cli.head(environmentPath)])
  return gitAvailability(version, head) === 'present'
}

interface WorktreeWatch {
  /** Gleich nachsehen, nicht erst im nächsten Abstand. */
  now(): void
  close(): void
}

/** Die Abstände des Beobachters: der Grundabstand von `poll` und das seltene Nachsehen, ob Git taugt. */
interface WatchTimes {
  checkMs: number
  recheckMs: number
}

/**
 * Meldet die Worktrees und danach jede Änderung, mit `git`. Ohne nutzbares
 * Git eine leere Liste mit `none`; ob es inzwischen taugt, sieht er alle
 * `recheckMs` nach. Ist der Ordner nicht der Hauptordner des Repos, ebenso,
 * und er hört auf. `roots` erfährt die Ordner bei jedem Blick.
 */
export function watchWorktrees(
  environmentPath: string,
  show: (worktrees: WorktreeView[], support: WorktreeSupport, paths: Omit<WorktreeLook, 'views'>) => void,
  roots: (paths: string[]) => void,
  sources: WorktreeSources,
  memory: WorktreeMemory,
  { checkMs, recheckMs }: WatchTimes = { checkMs: CHECK_MS, recheckMs: RECHECK_MS }
): WorktreeWatch {
  let closed = false
  let poller: ReturnType<typeof poll<WorktreeLook>> | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let empty = false
  let reflog: { close(): void } | undefined
  const cache: AheadCache = new Map()
  const committedCache: CommittedCache = new Map()
  /** Die Pfade aus `git status` je Worktree beim letzten Blick. */
  let last: Record<string, readonly string[]> = {}
  /** Keine Worktrees, nur einmal gemeldet, bis wieder welche kommen. */
  const none = () => {
    if (closed || empty) return
    empty = true
    roots([])
    show([], 'none', { changed: {}, committed: {} })
  }
  const shown = ({ views, ...paths }: WorktreeLook) => {
    empty = false
    show(views, 'git', paths)
  }
  function follow(): void {
    poller = poll<WorktreeLook>({
      async look() {
        const seen = await readWorktrees(
          environmentPath,
          sources,
          memory,
          { cache, committedCache, last },
          (paths) => !closed && roots(paths)
        )
        if (typeof seen === 'object') last = seen.changed
        if (seen !== NOT_MAIN) return seen
        none()
        poller?.close()
        return undefined
      },
      same: sameLooks,
      async apply(worktrees, live) {
        if (live()) shown(worktrees)
        return true
      },
      ms: checkMs,
      // Bis zum nächsten Blick gilt der letzte Stand.
      failed: (error) => sources.log.error('worktrees.look', error)
    })
    // Bewegt sich ein `HEAD`, gleich nachsehen (worktree-management/21).
    reflog = followReflog(environmentPath, sources, () => poller?.now())
  }
  function check(): void {
    retry = undefined
    void usable(environmentPath, sources)
      .catch((error: unknown) => {
        sources.log.error('worktrees.usable', error)
        return false
      })
      .then((present) => {
        if (closed) return
        if (present) return follow()
        none()
        retry = setTimeout(check, recheckMs)
      })
  }
  check()
  return {
    now: () => poller?.now(),
    close() {
      closed = true
      clearTimeout(retry)
      poller?.close()
      reflog?.close()
    }
  }
}

/** Was `createWorktrees` von außen braucht. */
interface WorktreesParts extends WorktreeSources {
  appData: AppData
  /** Der Ort der Worktrees aus „Workflow konfigurieren“ (worktree-management/05). */
  locationOf?: (environmentPath: string) => Promise<string>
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
export function createWorktrees({ appData, rootsChanged, ...parts }: WorktreesParts) {
  /** Der Ort je Umgebung, wie Dialog und Anlegen ihn zuletzt lasen: für `locationFolderOf`. */
  const locations = new Map<string, string>()
  const sources: WorktreeSources & Pick<WorktreesParts, 'locationOf'> = {
    ...parts,
    async locationOf(environmentPath) {
      const location = (await parts.locationOf?.(environmentPath)) ?? ''
      locations.set(environmentPath, location)
      return location
    }
  }
  const memory = createWorktreeMemory(appData, sources.log, sources.platform)
  const { noteCreated, discardCancelled, ...removal } = createWorktreeRemoval(sources, memory, changed)
  const windows = new WindowPart<WorktreesOfWindow>()
  /** Die Ordner je Beobachter; je Umgebung gelten die aller ihrer Fenster. */
  const watched = new Map<WorktreesOfWindow, { environmentPath: string; paths: string[] }>()
  /**
   * Gerade angelegte Worktrees je Umgebung: Sie gelten sofort als Ordner der
   * Umgebung, nicht erst, wenn ein Beobachter sie gelistet hat. So findet ein
   * zweiter Start (Vertrauensfrage, „Erneut versuchen“) seinen Worktree auch,
   * während der Beobachter noch nachsieht.
   */
  const fresh = new Map<string, string[]>()
  /** Die zuletzt gemeldeten Worktrees je Beobachter mit den Pfaden aus `git status`, für das Board (worktree-management/12). */
  const shown = new Map<WorktreesOfWindow, { environmentPath: string; views: ViewWithChanges[] }>()
  /** Wer erfährt, dass sich die gemeldeten Worktrees einer Umgebung geändert haben. */
  const viewListeners = new Set<(environmentPath: string) => void>()

  /**
   * Die zuletzt gemeldeten Worktrees der Umgebung, aus allen ihren Fenstern, mit
   * den Pfaden, die `git status` darin nennt; leer ohne Fenster.
   */
  function viewsOf(environmentPath: string): readonly ViewWithChanges[] {
    const seen = new Map<string, ViewWithChanges>()
    for (const entry of shown.values()) {
      if (entry.environmentPath !== environmentPath) continue
      for (const view of entry.views) if (!seen.has(view.path)) seen.set(view.path, view)
    }
    return [...seen.values()]
  }

  function setViews(owner: WorktreesOfWindow, environmentPath: string, views: ViewWithChanges[] | undefined): void {
    if (views) shown.set(owner, { environmentPath, views })
    else if (!shown.delete(owner)) return
    for (const listener of viewListeners) listener(environmentPath)
  }

  /** Meldet jede Änderung der Worktrees einer Umgebung, auch wenn ihr letztes Fenster sie nicht mehr beobachtet. */
  function onViewsChanged(listener: (environmentPath: string) => void): Disposable {
    viewListeners.add(listener)
    return { dispose: () => viewListeners.delete(listener) }
  }

  function rootsOf(environmentPath: string): readonly string[] {
    const paths = [...watched.values()].flatMap((entry) =>
      entry.environmentPath === environmentPath ? entry.paths : []
    )
    return [...new Set([...paths, ...(fresh.get(environmentPath) ?? [])])]
  }

  function setRoots(owner: WorktreesOfWindow, environmentPath: string, paths: string[] | undefined): void {
    const before = rootsOf(environmentPath)
    if (paths) watched.set(owner, { environmentPath, paths })
    else watched.delete(owner)
    // Hat ein Beobachter den neuen Worktree gelistet, gilt seine Liste.
    const waiting = (fresh.get(environmentPath) ?? []).filter(
      (path) => !paths?.some((listed) => sameFolder(listed, path, sources.platform))
    )
    if (waiting.length) fresh.set(environmentPath, waiting)
    else fresh.delete(environmentPath)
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
    owner.release = () => {
      setRoots(owner, environmentPath, undefined)
      setViews(owner, environmentPath, undefined)
    }
    owner.watch = watchWorktrees(
      environmentPath,
      (worktrees, support, { changed, committed }) => {
        publish(contents, git.worktreeSupport, support)
        publish(contents, git.worktrees, worktrees)
        setViews(
          owner,
          environmentPath,
          worktrees.map((view) => ({
            ...view,
            changed: changed[view.path] ?? [],
            committed: committed[view.path] ?? []
          }))
        )
      },
      (paths) => setRoots(owner, environmentPath, paths),
      sources,
      memory
    )
  }

  /** Die Arbeitsordner der Sessions der Umgebung haben sich geändert: Ihre Beobachter sehen gleich nach. */
  function sessionsChanged(environmentPath: string): void {
    for (const [owner, entry] of watched) if (entry.environmentPath === environmentPath) owner.watch?.now()
  }

  /**
   * Legt einen Worktree für eine neue Session an (worktree-management/04) und
   * lässt die Beobachter der Umgebung gleich nachsehen: Erst mit seinem Ordner
   * gehört die Session dort zur Umgebung. `signal` bricht ab (worktree-management/19).
   */
  async function create(
    environmentPath: string,
    request: Extract<WorktreeRequest, { kind: 'new' }>,
    signal?: AbortSignal
  ): Promise<NewWorktreeResult> {
    const added = await createWorktree(environmentPath, request, sources, memory, signal)
    noteCreated(environmentPath, added)
    // Abgebrochen (worktree-management/19): Ein halber Worktree geht gleich wieder.
    const created = signal?.aborted ? await discardCancelled(environmentPath, added) : added
    if ('path' in created) {
      fresh.set(environmentPath, [...(fresh.get(environmentPath) ?? []), created.path])
      rootsChanged()
      sessionsChanged(environmentPath)
    }
    return created
  }

  /** Nach Aufräumen oder Entfernen: Sessions neu zuordnen, die Beobachter sehen gleich nach. */
  function changed(environmentPath: string): void {
    rootsChanged()
    sessionsChanged(environmentPath)
  }

  /**
   * Entfernt die verwaisten Einträge, genau die bestätigten (worktree-management/11, Q30).
   * Lief `prune`, auch nur halb (`kept`, `unconfirmed`), ändern sich die Ordner.
   */
  async function removeMissing(environmentPath: string, confirmed: readonly string[]) {
    const result = await removeEntries(environmentPath, confirmed, sources, memory)
    if (result.ok || result.reason === 'kept' || result.reason === 'unconfirmed') changed(environmentPath)
    return result
  }

  return {
    rootsOf,
    show,
    sessionsChanged,
    create,
    /**
     * Der Ordner, in dem neue Worktrees der Umgebung entstehen, ohne `await`
     * (der Start meldet ihn vor dem ersten): nach dem Ort, den Dialog oder
     * Anlegen zuletzt lasen, sonst ab Werk neben dem Ordner.
     */
    locationFolderOf: (environmentPath: string): string | undefined =>
      worktreeLocation(environmentPath, 'x', sources.platform, locations.get(environmentPath))?.folder,
    /** Was der Dialog zur Wahl eines Worktrees braucht. */
    form: (environmentPath: string, subject: { ticket?: string | undefined; feature?: string | undefined }) =>
      worktreeForm(environmentPath, subject, sources),
    /** Was der Agent über einen Worktree erfährt, mit seinem Port-Block (worktree-management/07). */
    agentWorktreeOf: (environmentPath: string, worktreePath: string) =>
      agentWorktree(environmentPath, worktreePath, sources, memory),
    viewsOf,
    onViewsChanged,
    /** Was die Ansicht des Worktrees `path` (oder mit `null` des Hauptordners) zeigt (worktree-management/16). */
    details: (environmentPath: string, path: string | null) => worktreeDetails(environmentPath, path, sources, memory),
    /**
     * Die Datei `file` im Worktree `path` zum Öffnen mit dem Programm des Systems,
     * nur wenn das Fenster den Worktree kennt (`worktreeFileToOpen`); sonst nichts.
     */
    fileIn: async (environmentPath: string, path: string, file: string): Promise<string | undefined> =>
      rootsOf(environmentPath).includes(path) ? worktreeFileToOpen(path, file, sources) : undefined,
    /** Was die Rückfrage beim Aufräumen nennt. */
    cleanUpPreview: (environmentPath: string, path: string) => cleanUpPreview(environmentPath, path, sources),
    // Aufräumen, „Worktree entfernen …“, halben Worktree verwerfen (worktree-removal.ts).
    ...removal,
    /** Was die Rückfrage bei „Eintrag entfernen …“ nennt. */
    removeEntriesPreview: (environmentPath: string) => removeEntriesPreview(environmentPath, sources, memory),
    removeEntries: removeMissing,
    /** Die entfernten Worktrees der Umgebung: Ihre Sessions gehören weiter zu ihr, als „Worktree entfernt“. */
    removedOf: (environmentPath: string) => memory.removedOf(environmentPath),
    /** Ob die Vorbereitung beim Start bis zum Ende lief (worktree-management/19); „nicht vorbereitet“ liest Ticket 20. */
    markPrepared: memory.markPrepared
  }
}

/** Die Worktrees, wie `createWorktrees` sie anlegt. */
export type Worktrees = ReturnType<typeof createWorktrees>
