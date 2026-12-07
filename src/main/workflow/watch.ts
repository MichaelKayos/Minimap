/**
 * Beobachtet je Fenster den Basisordner seiner Umgebung und meldet bei jeder
 * Änderung den neuen Stand aller Features und Tickets. Dazu die
 * Workflow-Konfiguration im Repository und die Ordner der Session-Vorlagen.
 */
import { join } from 'node:path'
import { watch, type FSWatcher } from 'chokidar'
import type { WebContents } from 'electron'
import { workflow } from '../../shared/contract/workflow'
import { REPO_CONFIG_PATH, type WorkflowSnapshot } from '../../shared/workflow/model'
import { publish } from '../ipc/publish'
import { scopeOf, WindowPart, type Disposable } from '../ipc/window-scope'
import { logError } from '../logger'
import { readWorkflow, resolveRoot } from './read'
import { repoTemplatesFolder, watchTemplateFolder, type TemplateFolderWatch } from './templates'

/** So lange sammelt die App Änderungen, bevor sie neu liest. */
const COLLECT_MS = 120
/** Gibt es den Basisordner nicht, sieht die App so oft nach, ob er entstanden ist. */
const RETRY_MS = 2_000
/** So lange darf ein Stand höchstens zurückgehalten werden, während sich ständig etwas ändert. */
const HOLD_MS = 1_000

/** Wer erfährt, dass sich `.minimap/workflow.json` einer Umgebung geändert hat (workflow-board/41). */
let repoConfigListener: ((environmentPath: string, contents: WebContents) => void) | undefined

export function onRepoConfigChange(listener: (environmentPath: string, contents: WebContents) => void): void {
  repoConfigListener = listener
}

/**
 * Wer erfährt, dass sich die Vorlagen einer Umgebung geändert haben
 * (session-templates/03), und wo die lokalen liegen. Ohne Anmeldung beobachtet
 * die App keine Vorlagen.
 */
let templateWatch: { localFolder: string; listener: (environmentPath: string, contents: WebContents) => void } | undefined

export function onTemplatesChange(localFolder: string, listener: (environmentPath: string, contents: WebContents) => void): void {
  templateWatch = { localFolder, listener }
}

class WorkflowOfWindow implements Disposable {
  private watcher?: FSWatcher | undefined
  /** Beobachtet `.minimap/workflow.json` der Umgebung, auch bevor es sie gibt. */
  private configWatcher?: FSWatcher | undefined
  private configEnvironment?: string | undefined
  private configTimer?: NodeJS.Timeout | undefined
  /** Beobachten `.minimap/templates/` der Umgebung und die lokalen Vorlagen. */
  private templateWatchers: TemplateFolderWatch[] = []
  private templatesEnvironment?: string | undefined
  private timer?: NodeJS.Timeout | undefined
  private retry?: NodeJS.Timeout | undefined
  private reading = false
  private stale = false
  private closed = false
  private sent?: string | undefined
  private key = ''
  /** Zählt Änderungen. Ein Lesen, das eine neuere überholt hat, meldet nichts: Sein Stand ist alt. */
  private changes = 0
  /** Wann zuletzt ein Stand ging. Ändert sich ständig etwas, geht spätestens nach `HOLD_MS` doch einer. */
  private sentAt = 0

  constructor(private readonly contents: WebContents) {}

  /** Beobachtet ab jetzt diesen Basisordner. Derselbe Ordner liest nur neu. */
  show(environmentPath: string, root: string): void {
    this.watchConfig(environmentPath)
    this.watchTemplates(environmentPath)
    const key = `${environmentPath}\0${root}`
    if (key === this.key) {
      this.schedule()
      return
    }
    this.key = key
    this.sent = undefined
    this.restart(environmentPath, root)
  }

  /** Die Datei bleibt beobachtet, solange das Fenster dieselbe Umgebung zeigt, auch wenn der Basisordner wechselt. */
  private watchConfig(environmentPath: string): void {
    if (this.configEnvironment === environmentPath || this.closed) return
    void this.configWatcher?.close()
    this.configEnvironment = environmentPath
    this.configWatcher = watch(join(environmentPath, ...REPO_CONFIG_PATH.split('/')), { ignoreInitial: true, followSymlinks: false, atomic: false })
    this.configWatcher
      .on('all', () => {
        clearTimeout(this.configTimer)
        this.configTimer = setTimeout(() => {
          if (!this.closed && !this.contents.isDestroyed()) repoConfigListener?.(environmentPath, this.contents)
        }, COLLECT_MS)
      })
      .on('error', (error) => logError(`Beobachten von ${REPO_CONFIG_PATH} in ${environmentPath}`, error))
  }

  /** Die Vorlagen bleiben beobachtet, solange das Fenster dieselbe Umgebung zeigt. */
  private watchTemplates(environmentPath: string): void {
    if (!templateWatch || this.templatesEnvironment === environmentPath || this.closed) return
    for (const watcher of this.templateWatchers) watcher.close()
    this.templatesEnvironment = environmentPath
    const { localFolder, listener } = templateWatch
    const changed = (): void => {
      if (!this.closed && !this.contents.isDestroyed()) listener(environmentPath, this.contents)
    }
    this.templateWatchers = [repoTemplatesFolder(environmentPath), localFolder].map((folder) => watchTemplateFolder(folder, changed))
  }

  /** Neuer Wächter für denselben Ordner. Ein unveränderter Stand geht nicht noch einmal ans Fenster. */
  private restart(environmentPath: string, root: string): void {
    void this.watcher?.close()
    this.watcher = undefined
    clearTimeout(this.retry)
    void this.start(environmentPath, root)
  }

  private async start(environmentPath: string, root: string): Promise<void> {
    const key = this.key
    const resolved = await resolveRoot(environmentPath, root)
    if (this.closed || key !== this.key) return
    if ('path' in resolved) {
      // Feature-Ordner, `issues/` und die Dateien darin.
      this.watcher = watch(resolved.path, { depth: 2, ignoreInitial: true, followSymlinks: false, atomic: false })
      this.watcher
        .on('all', () => this.schedule())
        .on('error', (error) => logError(`Beobachten von ${resolved.path}`, error))
    }
    await this.read()
  }

  schedule(): void {
    if (this.closed) return
    this.changes++
    this.timer ??= setTimeout(() => {
      this.timer = undefined
      void this.read()
    }, COLLECT_MS)
  }

  /** Immer nur einmal zur Zeit, damit kein alter Stand den neuen überholt. */
  private async read(): Promise<void> {
    if (this.reading) {
      this.stale = true
      return
    }
    this.reading = true
    const key = this.key
    const changes = this.changes
    const [environmentPath = '', root = ''] = key.split('\0')
    let snapshot: WorkflowSnapshot
    try {
      snapshot = await readWorkflow(environmentPath, root)
    } catch (error) {
      logError(`Workflow lesen in ${environmentPath}`, error)
      snapshot = { root, problem: 'unreadable', features: [], tickets: [], unreadable: [] }
    }
    this.reading = false
    if (this.closed) return
    // Inzwischen geändert, etwa durch ein eigenes Schreiben: Das nächste Lesen meldet den neuen Stand.
    // Hört das Ändern nicht auf, geht nach `HOLD_MS` trotzdem dieser Stand, damit das Board nicht stehen bleibt.
    const overtaken = changes !== this.changes && Date.now() - this.sentAt < HOLD_MS
    if (key === this.key && !overtaken) {
      const state = JSON.stringify(snapshot)
      if (state !== this.sent && !this.contents.isDestroyed()) {
        this.sent = state
        this.sentAt = Date.now()
        publish(this.contents, workflow.snapshot, snapshot)
      }
      // Ohne Basisordner meldet kein Wächter, wenn er entsteht.
      clearTimeout(this.retry)
      if (snapshot.problem) {
        this.retry = setTimeout(() => {
          // Neu anfangen: Vielleicht gibt es den Ordner jetzt, dann braucht er einen Wächter.
          if (key === this.key && !this.closed) this.restart(environmentPath, root)
        }, RETRY_MS)
      }
    }
    if (this.stale) {
      this.stale = false
      this.schedule()
    }
  }

  dispose(): void {
    this.closed = true
    clearTimeout(this.timer)
    clearTimeout(this.retry)
    clearTimeout(this.configTimer)
    void this.watcher?.close()
    void this.configWatcher?.close()
    for (const watcher of this.templateWatchers) watcher.close()
  }
}

const watchers = new WindowPart<WorkflowOfWindow>()

/** Das Fenster zeigt den Workflow dieser Umgebung. Der Stand kommt über `workflow.snapshot`. */
export function showWorkflow(environmentPath: string, root: string, contents: WebContents): void {
  watchers.of(scopeOf(contents), () => new WorkflowOfWindow(contents)).show(environmentPath, root)
}

/** Nach einem eigenen Schreiben gleich neu lesen, statt auf den Wächter zu warten. */
export function refreshWorkflow(contents: WebContents): void {
  watchers.find(scopeOf(contents))?.schedule()
}
