/**
 * Die Worktrees einer Umgebung (worktree-management/08, ADR 0016): je Fenster
 * einer Umgebung ein `poll`, wie die Statusleiste (ADR 0017). Je Blick ein
 * `git worktree list`; für jeden Worktree dazu `git status` und, nur wenn sich
 * ein Commit bewegt hat, `git rev-list --count` (der Reiter „Worktrees“ zeigt
 * den Zustand aller, worktree-management/09), höchstens `PARALLEL` zugleich. Ob es den Ordner eines Worktrees gibt, sagt ein Blick
 * aufs Dateisystem, nicht Git. Die Ordner der Worktrees hält das Objekt für die
 * Zuordnung der Sessions (`rootsOf`) bereit, sofort und ohne `git`.
 */
import { gitAvailability } from '../../shared/git/git-availability'
import { commitCountOf, type WorktreeEntry } from '../../shared/git/worktree-output'
import {
  ownerOfBranch,
  worktreeState,
  type WorktreeState,
  type WorktreeSupport,
  type WorktreeView
} from '../../shared/git/worktrees'
import { cwdMatches, type PathPlatform } from '../../shared/path-containment'
import { git } from '../../shared/contract/git'
import { poll } from '../../shared/util/follow'
import { publish } from '../page/publish'
import { WindowPart, type ScopeOf } from '../page/window-scope'
import type { AppData } from '../ports/app-data'
import type { Disposable } from '../ports/disposable'
import type { GitCli } from '../ports/git-cli'
import type { WorktreeFiles } from '../ports/git-files'
import type { Logger } from '../ports/logger'
import type { Page } from '../ports/page'
import { createWorktreeMemory, type WorktreeMemory } from './worktree-memory'
import { changesIn, listOf, NOT_MAIN } from './worktree-list'
import type { WorktreeRequest } from '../../shared/new-session'
import { createWorktree, worktreeForm, type NewWorktreeResult } from './new-worktree'
import { worktreeLocation } from '../../shared/git/new-worktree'
import { agentWorktree } from './agent-worktree'
import { cleanUpPreview, cleanUpWorktree, removeEntries, removeEntriesPreview } from './worktree-cleanup'

/**
 * Der Grundabstand: das nächste Nachsehen fünf Sekunden nach dem Ende des
 * vorigen; ohne Änderung nach fünf Sekunden alle zehn, nach dreißig alle
 * zwanzig (`poll`). Ruhiger als die Statusleiste (zwei Sekunden): Ein Blick
 * startet bis zu zwei `git` je Worktree mit Session.
 */
const CHECK_MS = 5_000

/** Taugt `git` nicht, sieht es so selten wieder nach, ob es inzwischen taugt (etwa nach `git init`). */
const RECHECK_MS = 60_000

/** So viele Worktrees sieht ein Blick zugleich an, je bis zu zwei `git`. */
const PARALLEL = 4

interface WorktreeSources {
  cli: GitCli
  files: WorktreeFiles
  platform: PathPlatform
  log: Pick<Logger, 'error'>
  /** Die Uhr für „zuerst gesehen“; ohne Angabe die des Systems. */
  now?: () => number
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

/** Die Zahl der Commits voraus, gemerkt je Worktree für ein Paar aus seinem und dem Commit der Basis. */
type AheadCache = Map<string, { key: string; ahead: number }>

/**
 * Commits des Branches, die der Basis fehlen; `no-base` ohne Branch oder Basis,
 * `null` bei einem Fehler. Hat sich weder sein Commit noch der der Basis bewegt
 * (beide aus der Liste), gilt die letzte Zahl; ein Fehler wird nie gemerkt.
 */
async function aheadOf(
  environmentPath: string,
  entry: WorktreeEntry,
  base: { name: string | null; head: string | null },
  cli: GitCli,
  cache: AheadCache
): Promise<number | 'no-base' | null> {
  if (!entry.branch || !base.name) return 'no-base'
  const key = `${entry.branch}:${entry.head}:${base.name}:${base.head}`
  const known = cache.get(entry.path)
  if (known?.key === key && base.head) return known.ahead
  const ahead = commitCountOf(await cli.countCommits(environmentPath, base.name, entry.branch))
  if (ahead === undefined) {
    cache.delete(entry.path)
    return null
  }
  cache.set(entry.path, { key, ahead })
  return ahead
}

/** Was der Zustand eines Worktrees braucht: die Umgebung, der Hauptordner und was schon bekannt ist. */
interface StateInputs {
  environmentPath: string
  main: WorktreeEntry | undefined
  cli: GitCli
  memory: WorktreeMemory
  cache: AheadCache
}

/** Der Zustand eines Worktrees; „hatte Commits“ merkt sich das Gedächtnis. */
async function stateOf(
  entry: WorktreeEntry,
  folder: boolean,
  base: string | null,
  { environmentPath, main, cli, memory, cache }: StateInputs
): Promise<WorktreeState | null> {
  if (!folder) return { kind: 'missing' }
  const baseHead = base === main?.branch ? (main?.head ?? null) : null
  const changes = await changesIn(entry.path, cli)
  const ahead = await aheadOf(environmentPath, entry, { name: base, head: baseHead }, cli, cache)
  const gained = typeof ahead === 'number' && ahead > 0
  if (gained && entry.branch) memory.rememberCommits(environmentPath, entry.path, entry.branch)
  const hadCommits = memory.recall(environmentPath, entry.path, entry.branch).hadCommits
  return worktreeState({ folder, changes, ahead, hadCommits })
}

/**
 * Die Worktrees der Umgebung mit Besitzer, Basis, Zustand und wann Minimap sie
 * zuerst sah. `roots` erfährt die Ordner vor den Blicken in die Worktrees.
 */
async function readWorktrees(
  environmentPath: string,
  sources: WorktreeSources,
  memory: WorktreeMemory,
  cache: AheadCache,
  roots: (paths: string[]) => void
): Promise<WorktreeView[] | typeof NOT_MAIN | undefined> {
  const { cli, files } = sources
  // Fehlt der Hauptordner, scheiterte `git` wie ein fehlendes Programm: vorher nachsehen.
  if ((await files.kind(environmentPath)) !== 'directory') {
    roots([])
    return []
  }
  const list = await listOf(environmentPath, sources)
  if (list === undefined || list === NOT_MAIN) return list
  const paths = list.linked.map((entry) => entry.path)
  roots(paths)
  memory.keepOnly(environmentPath, paths)
  for (const path of cache.keys()) if (!paths.includes(path)) cache.delete(path)
  const since = memory.seenSince(environmentPath, paths, (sources.now ?? Date.now)())
  const inputs: StateInputs = { environmentPath, main: list.main, cli, memory, cache }
  return mapLimited(list.linked, PARALLEL, async (entry, at): Promise<WorktreeView> => {
    const known = memory.recall(environmentPath, entry.path, entry.branch)
    // Was Minimap beim Anlegen merkte, gilt vor dem Branch: Ein Zusatz wie in `minimap/board-2`
    // (worktree-management/04) liest sich sonst als Feature `board-2`.
    const owner = known.owner ?? ownerOfBranch(entry.branch) ?? { kind: 'none' }
    const folder = (await files.kind(entry.path)) === 'directory'
    const base = known.base ?? list.main?.branch ?? null
    const state = await stateOf(entry, folder, base, inputs)
    return { path: entry.path, branch: entry.branch, base, owner, state, since: since[at]! }
  })
}

const sameViews = (a: WorktreeView[], b: WorktreeView[]): boolean => JSON.stringify(a) === JSON.stringify(b)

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
  show: (worktrees: WorktreeView[], support: WorktreeSupport) => void,
  roots: (paths: string[]) => void,
  sources: WorktreeSources,
  memory: WorktreeMemory,
  { checkMs, recheckMs }: WatchTimes = { checkMs: CHECK_MS, recheckMs: RECHECK_MS }
): WorktreeWatch {
  let closed = false
  let poller: ReturnType<typeof poll<WorktreeView[]>> | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let empty = false
  const cache: AheadCache = new Map()
  /** Keine Worktrees, nur einmal gemeldet, bis wieder welche kommen. */
  const none = () => {
    if (closed || empty) return
    empty = true
    roots([])
    show([], 'none')
  }
  const shown = (worktrees: WorktreeView[]) => {
    empty = false
    show(worktrees, 'git')
  }
  function follow(): void {
    poller = poll<WorktreeView[]>({
      async look() {
        const seen = await readWorktrees(environmentPath, sources, memory, cache, (paths) => !closed && roots(paths))
        if (seen !== NOT_MAIN) return seen
        none()
        poller?.close()
        return undefined
      },
      same: sameViews,
      async apply(worktrees, live) {
        if (live()) shown(worktrees)
        return true
      },
      ms: checkMs,
      // Bis zum nächsten Blick gilt der letzte Stand.
      failed: (error) => sources.log.error('worktrees.look', error)
    })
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
  /** Die zuletzt gemeldeten Worktrees je Beobachter, für das Board (worktree-management/12). */
  const shown = new Map<WorktreesOfWindow, { environmentPath: string; views: WorktreeView[] }>()
  /** Wer erfährt, dass sich die gemeldeten Worktrees einer Umgebung geändert haben. */
  const viewListeners = new Set<(environmentPath: string) => void>()

  /** Die zuletzt gemeldeten Worktrees der Umgebung, aus allen ihren Fenstern; leer ohne Fenster. */
  function viewsOf(environmentPath: string): readonly WorktreeView[] {
    const seen = new Map<string, WorktreeView>()
    for (const entry of shown.values()) {
      if (entry.environmentPath !== environmentPath) continue
      for (const view of entry.views) if (!seen.has(view.path)) seen.set(view.path, view)
    }
    return [...seen.values()]
  }

  function setViews(owner: WorktreesOfWindow, environmentPath: string, views: WorktreeView[] | undefined): void {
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

  const samePath = (a: string, b: string) => cwdMatches(a, b, sources.platform) && cwdMatches(b, a, sources.platform)

  function setRoots(owner: WorktreesOfWindow, environmentPath: string, paths: string[] | undefined): void {
    const before = rootsOf(environmentPath)
    if (paths) watched.set(owner, { environmentPath, paths })
    else watched.delete(owner)
    // Hat ein Beobachter den neuen Worktree gelistet, gilt seine Liste.
    const waiting = (fresh.get(environmentPath) ?? []).filter(
      (path) => !paths?.some((listed) => samePath(listed, path))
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
      (worktrees, support) => {
        publish(contents, git.worktreeSupport, support)
        publish(contents, git.worktrees, worktrees)
        setViews(owner, environmentPath, worktrees)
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
   * gehört die Session dort zur Umgebung.
   */
  async function create(
    environmentPath: string,
    request: Extract<WorktreeRequest, { kind: 'new' }>
  ): Promise<NewWorktreeResult> {
    const created = await createWorktree(environmentPath, request, sources, memory)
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
   * Räumt einen Worktree auf (worktree-management/11); `running` sagt, ob
   * gerade eine Session darin läuft. Auch ein halber Erfolg ändert die Ordner.
   */
  async function cleanUp(environmentPath: string, path: string, running: (path: string) => Promise<boolean>) {
    const result = await cleanUpWorktree(environmentPath, path, sources, memory, running)
    if (result.ok || result.reason === 'branch-kept' || result.reason === 'timeout') changed(environmentPath)
    return result
  }

  /** Entfernt die verwaisten Einträge, genau die bestätigten (worktree-management/11, Q30). */
  async function removeMissing(environmentPath: string, confirmed: readonly string[]) {
    const result = await removeEntries(environmentPath, confirmed, sources, memory)
    if (result.ok) changed(environmentPath)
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
      agentWorktree(environmentPath, worktreePath, sources.cli, memory),
    viewsOf,
    onViewsChanged,
    /** Was die Rückfrage beim Aufräumen nennt. */
    cleanUpPreview: (environmentPath: string, path: string) => cleanUpPreview(environmentPath, path, sources),
    cleanUp,
    /** Was die Rückfrage bei „Eintrag entfernen …“ nennt. */
    removeEntriesPreview: (environmentPath: string) => removeEntriesPreview(environmentPath, sources, memory),
    removeEntries: removeMissing,
    /** Die entfernten Worktrees der Umgebung: Ihre Sessions gehören weiter zu ihr, als „Worktree entfernt“. */
    removedOf: (environmentPath: string) => memory.removedOf(environmentPath)
  }
}

/** Die Worktrees, wie `createWorktrees` sie anlegt. */
export type Worktrees = ReturnType<typeof createWorktrees>
