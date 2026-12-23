/**
 * Beobachtet je Fenster den Basisordner seiner Umgebung und meldet bei jeder
 * Änderung den neuen Stand aller Features und Tickets. Dazu denselben
 * Basisordner in jedem aktiven Worktree (worktree-management/12), die
 * Workflow-Konfiguration im Repository und die Ordner der Session-Vorlagen.
 */
import type { AbsolutePath } from '../../shared/brands'
import { join } from 'node:path'
import type { EnvironmentFiles } from '../ports/environment-files'
import { createStateSource, type StateSource } from '../page/state-source'
import type { FileWatch, FileWatcher, WatchEvent } from '../ports/file-watcher'
import type { Connection } from '../ports/connection'
import { collect, type Collector } from '../../shared/util/collect'
import { follow } from '../../shared/util/follow'
import { workflow } from '../../shared/contract/workflow'
import { REPO_CONFIG_PATH, type WorkflowSnapshot } from '../../shared/workflow/model'
import { publish } from '../page/publish'
import type { Disposable } from '../ports/disposable'
import { WindowPart, type ScopeOf } from '../page/connection-scope'
import type { Logger } from '../ports/logger'
import { resolveRoot, type ReadWorkflow } from './read'
import { repoTemplatesFolder, watchTemplateFolder, type TemplateFolderWatch } from './templates'
import { sameWorkflow } from './same-workflow'
import { readBoard, type BoardWorktreesOf } from './worktree-board'
import { gitFolder } from '../../shared/git/worktrees'

/** So lange sammelt die App Änderungen, bevor sie neu liest. */
const COLLECT_MS = 120
/** So lange darf ein Stand höchstens zurückgehalten werden, während sich ständig etwas ändert. */
const HOLD_MS = 1_000

type ChangeListener = (environmentPath: AbsolutePath, contents: Connection) => void
type SnapshotListener = (environmentPath: AbsolutePath, contents: Connection, snapshot: WorkflowSnapshot) => void

/**
 * Was die Wächter der Fenster teilen; es gehört zum Objekt aus `createBoardWatch`, nicht zum Modul (architecture/94).
 * `repoConfigListener`: Wer erfährt, dass sich `.minimap/workflow.json` einer Umgebung geändert hat
 * (workflow-board/41). `templateWatch`: Wer erfährt, dass sich die Vorlagen einer Umgebung geändert haben
 * (session-templates/03), und wo die lokalen liegen; ohne Anmeldung beobachtet die App keine Vorlagen.
 * `localTemplateWatches`: Der lokale Vorlagenordner ist für alle Fenster derselbe: ein Wächter, solange ihn ein
 * Fenster braucht, je Ordner die Fenster, die von einer Änderung erfahren.
 */
interface SharedWatch {
  /** Wer jeden neuen Stand eines Fensters erfährt (always-on-agents/04: der Wächter des Autopiloten). */
  readonly snapshotListeners: StateSource<Parameters<SnapshotListener>>
  repoConfigListener: ChangeListener | undefined
  templateWatch: { localFolder: string; listener: ChangeListener } | undefined
  readonly localTemplateWatches: Map<string, { watch: TemplateFolderWatch; listeners: Set<() => void> }>
}

function watchLocalTemplates(
  shared: SharedWatch,
  folder: string,
  changed: () => void,
  watcher: FileWatcher,
  log: Pick<Logger, 'error'>
): TemplateFolderWatch {
  let local = shared.localTemplateWatches.get(folder)
  if (!local) {
    const listeners = new Set<() => void>()
    const watch = watchTemplateFolder(
      folder,
      () => {
        for (const listener of listeners) listener()
      },
      log,
      watcher
    )
    local = { watch, listeners }
    shared.localTemplateWatches.set(folder, local)
  }
  const { listeners, watch } = local
  listeners.add(changed)
  return {
    close(): void {
      if (!listeners.delete(changed) || listeners.size > 0) return
      watch.close()
      shared.localTemplateWatches.delete(folder)
    }
  }
}

/** `touched` und `rescan` heißen: Es kann sich etwas geändert haben. Fehler stehen nur im Protokoll. */
const changedOn =
  (path: string, changed: () => void, log: Pick<Logger, 'error'>) =>
  (event: WatchEvent): void => {
    if (event.kind === 'error') log.error(`Beobachten von ${path}`, event.message)
    else if (event.kind !== 'ready') changed()
  }

class WorkflowOfWindow implements Disposable {
  private watcher?: FileWatch | undefined
  /** Beobachtet `.minimap/workflow.json` der Umgebung, auch bevor es sie gibt. */
  private configWatcher?: FileWatch | undefined
  private configEnvironment?: string | undefined
  private configCollector?: Collector | undefined
  /** Beobachten `.minimap/templates/` der Umgebung und die lokalen Vorlagen. */
  private templateWatchers: TemplateFolderWatch[] = []
  private templatesEnvironment?: string | undefined
  private closed = false
  private key = ''
  /** Je aktivem Worktree der Wächter seines Basisordners; `undefined`, solange er aufgelöst wird. */
  private readonly worktreeWatchers = new Map<string, FileWatch | undefined>()
  /** Was `key` nennt: die Umgebung und der Basisordner. */
  private shown: { environmentPath: AbsolutePath; root: string } | undefined
  /**
   * Lesen, Sammeln und Melden (`follow`). Ein Lesen, das eine neuere Änderung
   * überholt hat, meldet nichts: Sein Stand ist alt. Ändert sich ständig etwas,
   * geht spätestens nach `HOLD_MS` doch einer. Der Zähler gilt je Fenster (architecture/82).
   */
  private readonly snapshot = follow<WorkflowSnapshot>({
    read: () => this.read(),
    same: sameWorkflow,
    publish: (snapshot, revision) => {
      if (this.contents.isClosed()) return
      publish(this.contents, workflow.snapshot, { ...snapshot, revision })
      const environmentPath = this.shown?.environmentPath
      if (environmentPath) this.shared.snapshotListeners.emit(environmentPath, this.contents, snapshot)
    },
    collectMs: COLLECT_MS,
    holdMs: HOLD_MS,
    failed: (error) => this.log.error('Workflow melden', error)
  })

  private readonly contents: Connection
  private readonly files: EnvironmentFiles
  private readonly fileWatcher: FileWatcher
  private readonly log: Pick<Logger, 'error'>
  private readonly shared: SharedWatch
  private readonly readWorkflow: ReadWorkflow
  private readonly worktreesOf: BoardWorktreesOf
  private readonly reviewSince: BoardWatchParts['reviewSince']
  private readonly disposed: () => void
  constructor(
    contents: Connection,
    { files, watcher, log, readWorkflow, worktreesOf, reviewSince }: BoardWatchParts,
    shared: SharedWatch,
    disposed: () => void
  ) {
    this.contents = contents
    this.files = files
    this.fileWatcher = watcher
    this.log = log
    this.shared = shared
    this.reviewSince = reviewSince
    this.readWorkflow = readWorkflow
    this.worktreesOf = worktreesOf ?? (() => [])
    this.disposed = disposed
  }

  /** Beobachtet ab jetzt diesen Basisordner. Derselbe Ordner liest nur neu. */
  show(environmentPath: AbsolutePath, root: string): void {
    this.watchConfig(environmentPath)
    this.watchTemplates(environmentPath)
    const key = `${environmentPath}\0${root}`
    if (key === this.key) {
      this.schedule()
      return
    }
    this.key = key
    this.shown = { environmentPath, root }
    this.snapshot.forget()
    this.restart(environmentPath, root)
  }

  /** Die Datei bleibt beobachtet, solange das Fenster dieselbe Umgebung zeigt, auch wenn der Basisordner wechselt. */
  private watchConfig(environmentPath: AbsolutePath): void {
    if (this.configEnvironment === environmentPath || this.closed) return
    this.configWatcher?.close()
    this.configCollector?.cancel()
    this.configEnvironment = environmentPath
    const configCollector = collect(
      COLLECT_MS,
      () => {
        if (!this.closed && !this.contents.isClosed()) this.shared.repoConfigListener?.(environmentPath, this.contents)
      },
      { restart: true }
    )
    this.configCollector = configCollector
    this.configWatcher = this.fileWatcher.watch(
      join(environmentPath, ...REPO_CONFIG_PATH.split('/')),
      { depth: 0 },
      changedOn(`${REPO_CONFIG_PATH} in ${environmentPath}`, () => configCollector.touch(), this.log),
      { environment: environmentPath, owner: 'workflow.config' }
    )
  }

  /** Die Vorlagen bleiben beobachtet, solange das Fenster dieselbe Umgebung zeigt. */
  private watchTemplates(environmentPath: AbsolutePath): void {
    const { templateWatch } = this.shared
    if (!templateWatch || this.templatesEnvironment === environmentPath || this.closed) return
    for (const watcher of this.templateWatchers) watcher.close()
    this.templatesEnvironment = environmentPath
    const { localFolder, listener } = templateWatch
    const changed = (): void => {
      if (!this.closed && !this.contents.isClosed()) listener(environmentPath, this.contents)
    }
    this.templateWatchers = [
      watchTemplateFolder(repoTemplatesFolder(environmentPath), changed, this.log, this.fileWatcher),
      watchLocalTemplates(this.shared, localFolder, changed, this.fileWatcher, this.log)
    ]
  }

  /** Neuer Wächter für denselben Ordner. Ein unveränderter Stand geht nicht noch einmal ans Fenster. */
  private restart(environmentPath: AbsolutePath, root: string): void {
    this.watcher?.close()
    this.watcher = undefined
    this.closeWorktreeWatchers()
    void this.start(environmentPath, root)
  }

  /** Die aktiven Worktrees dieser Umgebung haben sich geändert: Wächter angleichen und neu lesen. */
  worktreesChanged(environmentPath: string): void {
    if (this.closed || !this.shown || this.shown.environmentPath !== environmentPath) return
    this.watchWorktrees(this.shown.environmentPath, this.shown.root)
    this.schedule()
  }

  /**
   * Ein Wächter je aktivem Worktree für seinen Basisordner, wie beim Hauptordner (Tiefe 2). Fehlt der
   * Basisordner dort oder führt er hinaus, beobachtet die App ihn nicht; gelesen wird er trotzdem.
   */
  private watchWorktrees(environmentPath: AbsolutePath, root: string): void {
    const key = this.key
    const active = new Set(this.worktreesOf(environmentPath).map(({ path }) => path))
    for (const [path, watch] of this.worktreeWatchers) {
      if (active.has(path)) continue
      watch?.close()
      this.worktreeWatchers.delete(path)
    }
    for (const path of active) {
      if (this.worktreeWatchers.has(path)) continue
      this.worktreeWatchers.set(path, undefined)
      void resolveRoot(this.files, gitFolder(path), root).then(
        (resolved) => {
          const wanted = !this.closed && key === this.key && this.worktreeWatchers.has(path)
          if (!wanted || this.worktreeWatchers.get(path)) return
          // Ohne Basisordner dort: beim nächsten Angleichen noch einmal versuchen.
          if (!('path' in resolved)) {
            this.worktreeWatchers.delete(path)
            return
          }
          const target = resolved.path
          this.worktreeWatchers.set(path, this.fileWatcher.watch(target, { depth: 2 }, this.boardEvents(target)))
        },
        (error: unknown) => {
          if (key === this.key && this.worktreeWatchers.get(path) === undefined) this.worktreeWatchers.delete(path)
          this.log.error(`Beobachten des Worktrees ${path}`, error)
        }
      )
    }
  }

  /** Der erste Stand kann vor dem Anschluss an den gemeinsamen Wächter eintreffen.
   * Bis ready fehlen Einzelmeldungen. Danach einmal nachlesen, auch wenn gerade eine
   * frühere Lesung läuft. Der Follower unterdrückt unveränderte Stände. */
  private boardEvents(target: string) {
    const key = this.key
    const changed = changedOn(target, () => this.schedule(), this.log)
    return (event: WatchEvent) => {
      if (this.closed || key !== this.key) return
      if (event.kind === 'ready') void this.snapshot.refresh()
      else changed(event)
    }
  }

  private closeWorktreeWatchers(): void {
    for (const watch of this.worktreeWatchers.values()) watch?.close()
    this.worktreeWatchers.clear()
  }

  private async start(environmentPath: AbsolutePath, root: string): Promise<void> {
    const key = this.key
    const resolved = await resolveRoot(this.files, environmentPath, root)
    if (this.closed || key !== this.key) return
    // Ohne Basisordner die Stelle, an der er liegen sollte: Entsteht er, meldet der Wächter das.
    // Nicht, wenn sie aus der Umgebung hinausführt: Dort beobachtet die App nichts.
    const watchable = 'path' in resolved || (resolved.problem !== 'invalid' && resolved.problem !== 'outside')
    const target = 'path' in resolved ? resolved.path : watchable ? join(environmentPath, root) : undefined
    if (target) {
      // Feature-Ordner, `issues/` und die Dateien darin.
      this.watcher = this.fileWatcher.watch(target, { depth: 2 }, this.boardEvents(target), {
        environment: environmentPath,
        owner: 'workflow.board'
      })
    }
    this.watchWorktrees(environmentPath, root)
    await this.snapshot.refresh()
  }

  schedule(): void {
    if (this.closed) return
    this.snapshot.touch()
  }

  /** Der Stand des gezeigten Basisordners; nicht lesbar ergibt `unreadable`. */
  private async read(): Promise<WorkflowSnapshot> {
    // Gelesen wird erst nach `show`.
    if (!this.shown) return { root: '', problem: 'unreadable', features: [], tickets: [], unreadable: [] }
    const { environmentPath, root } = this.shown
    try {
      const snapshot = await readBoard(
        this.readWorkflow,
        this.files,
        environmentPath,
        root,
        this.worktreesOf(environmentPath),
        this.log
      )
      if (!this.reviewSince) return snapshot
      const reviewSince = await this.reviewSince(environmentPath, snapshot).catch((error) => {
        this.log.error('Wartezeiten der Prüfliste lesen', error)
        return undefined
      })
      return reviewSince ? { ...snapshot, reviewSince } : snapshot
    } catch (error) {
      this.log.error(`Workflow lesen in ${environmentPath}`, error)
      return { root, problem: 'unreadable', features: [], tickets: [], unreadable: [] }
    }
  }

  dispose(): void {
    this.closed = true
    this.snapshot.close()
    this.configCollector?.cancel()
    this.watcher?.close()
    this.configWatcher?.close()
    this.closeWorktreeWatchers()
    for (const watcher of this.templateWatchers) watcher.close()
    this.disposed()
  }
}

/** Was die Wächter brauchen und woher sie lesen (`createBoardWatch`). */
interface BoardWatchParts {
  reviewSince?:
    | ((root: AbsolutePath, snapshot: WorkflowSnapshot) => Promise<Record<string, number> | undefined>)
    | undefined
  files: EnvironmentFiles
  /** Der Wächter der App (Port `FileWatcher`). */
  watcher: FileWatcher
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
  readWorkflow: ReadWorkflow
  /** Die aktiven Worktrees einer Umgebung (worktree-management/12); ohne liest das Board nur den Hauptordner. */
  worktreesOf?: BoardWorktreesOf | undefined
}

/**
 * Die Wächter des Boards, einer je Fenster, und was sie teilen (Zuhörer, lokaler Vorlagenordner). Der Zusammenbau
 * baut sie einmal; `onRepoConfigChange` und `onTemplatesChange` melden Zuhörer an diesem Objekt an, nicht am Modul.
 */
export function createBoardWatch(parts: BoardWatchParts) {
  const { scopeOf } = parts
  const shared: SharedWatch = {
    snapshotListeners: createStateSource(),
    repoConfigListener: undefined,
    templateWatch: undefined,
    localTemplateWatches: new Map()
  }
  const watchers = new WindowPart<WorkflowOfWindow>()
  /** Alle Wächter, solange ihr Fenster lebt: Eine Änderung der Worktrees trifft die ihrer Umgebung. */
  const open = new Set<WorkflowOfWindow>()
  return {
    /** Das Fenster zeigt den Workflow dieser Umgebung. Der Stand kommt über `workflow.snapshot`. */
    showWorkflow(environmentPath: AbsolutePath, root: string, contents: Connection): void {
      watchers
        .of(scopeOf(contents), () => {
          const window: WorkflowOfWindow = new WorkflowOfWindow(contents, parts, shared, () => open.delete(window))
          open.add(window)
          return window
        })
        .show(environmentPath, root)
    },
    /** Die aktiven Worktrees der Umgebung haben sich geändert (worktree-management/12): Ihre Fenster lesen neu. */
    worktreesChanged(environmentPath: string): void {
      for (const window of open) window.worktreesChanged(environmentPath)
    },
    /** Nach einem eigenen Schreiben gleich neu lesen, statt auf den Wächter zu warten. */
    refreshWorkflow(contents: Connection): void {
      watchers.find(scopeOf(contents))?.schedule()
    },
    /** Meldet jeden neuen Stand, den ein Fenster bekommt, mit Umgebung und Fenster; mehrere Zuhörer zugleich. */
    onSnapshot(listener: SnapshotListener): Disposable {
      return shared.snapshotListeners.on(listener)
    },
    /** Gibt die Anmeldung frei, solange sie noch die gültige ist. */
    onRepoConfigChange(listener: ChangeListener): Disposable {
      shared.repoConfigListener = listener
      return {
        dispose() {
          if (shared.repoConfigListener === listener) shared.repoConfigListener = undefined
        }
      }
    },
    onTemplatesChange(localFolder: string, listener: ChangeListener): Disposable {
      const own = { localFolder, listener }
      shared.templateWatch = own
      return {
        dispose() {
          if (shared.templateWatch === own) shared.templateWatch = undefined
        }
      }
    }
  }
}

export type BoardWatch = ReturnType<typeof createBoardWatch>
