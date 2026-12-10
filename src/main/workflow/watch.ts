/**
 * Beobachtet je Fenster den Basisordner seiner Umgebung und meldet bei jeder
 * Änderung den neuen Stand aller Features und Tickets. Dazu die
 * Workflow-Konfiguration im Repository und die Ordner der Session-Vorlagen.
 */
import { join } from 'node:path'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatch, FileWatcher, WatchEvent } from '../ports/file-watcher'
import type { Page } from '../ports/page'
import { fileWatcher } from '../adapters/chokidar/file-watcher'
import { collect, type Collector } from '../../shared/util/collect'
import { workflow } from '../../shared/contract/workflow'
import { REPO_CONFIG_PATH, type WorkflowSnapshot } from '../../shared/workflow/model'
import { publish } from '../page/publish'
import type { Disposable } from '../ports/disposable'
import { WindowPart, type ScopeOf } from '../page/window-scope'
import type { Logger } from '../ports/logger'
import { readWorkflow, resolveRoot } from './read'
import { sameWorkflow } from './same-workflow'
import { repoTemplatesFolder, watchTemplateFolder, type TemplateFolderWatch } from './templates'

/** So lange sammelt die App Änderungen, bevor sie neu liest. */
const COLLECT_MS = 120
/** So lange darf ein Stand höchstens zurückgehalten werden, während sich ständig etwas ändert. */
const HOLD_MS = 1_000

/** Wer erfährt, dass sich `.minimap/workflow.json` einer Umgebung geändert hat (workflow-board/41). */
let repoConfigListener: ((environmentPath: string, contents: Page) => void) | undefined

/** Gibt die Anmeldung frei, solange sie noch die gültige ist. */
export function onRepoConfigChange(listener: (environmentPath: string, contents: Page) => void): Disposable {
  repoConfigListener = listener
  return {
    dispose() {
      if (repoConfigListener === listener) repoConfigListener = undefined
    }
  }
}

/**
 * Wer erfährt, dass sich die Vorlagen einer Umgebung geändert haben
 * (session-templates/03), und wo die lokalen liegen. Ohne Anmeldung beobachtet
 * die App keine Vorlagen.
 */
let templateWatch: { localFolder: string; listener: (environmentPath: string, contents: Page) => void } | undefined

export function onTemplatesChange(
  localFolder: string,
  listener: (environmentPath: string, contents: Page) => void
): Disposable {
  const own = { localFolder, listener }
  templateWatch = own
  return {
    dispose() {
      if (templateWatch === own) templateWatch = undefined
    }
  }
}

/**
 * Der lokale Vorlagenordner ist für alle Fenster derselbe: ein Wächter je
 * Prozess, solange ihn ein Fenster braucht. Je Ordner die Fenster, die von
 * einer Änderung erfahren.
 */
const localTemplateWatches = new Map<string, { watch: TemplateFolderWatch; listeners: Set<() => void> }>()

function watchLocalTemplates(
  folder: string,
  changed: () => void,
  watcher: FileWatcher,
  log: Pick<Logger, 'error'>
): TemplateFolderWatch {
  let shared = localTemplateWatches.get(folder)
  if (!shared) {
    const listeners = new Set<() => void>()
    const watch = watchTemplateFolder(
      folder,
      () => {
        for (const listener of listeners) listener()
      },
      log,
      undefined,
      watcher
    )
    shared = { watch, listeners }
    localTemplateWatches.set(folder, shared)
  }
  const { listeners, watch } = shared
  listeners.add(changed)
  return {
    close(): void {
      if (!listeners.delete(changed) || listeners.size > 0) return
      watch.close()
      localTemplateWatches.delete(folder)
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
  private readonly collector = collect(COLLECT_MS, () => void this.read())
  private reading = false
  private stale = false
  private closed = false
  private sent?: WorkflowSnapshot | undefined
  private key = ''
  /** Zählt Änderungen. Ein Lesen, das eine neuere überholt hat, meldet nichts: Sein Stand ist alt. */
  private changes = 0
  /** Wann zuletzt ein Stand ging. Ändert sich ständig etwas, geht spätestens nach `HOLD_MS` doch einer. */
  private sentAt = 0
  /** Der Zähler der Stände dieses Fensters; jeder Stand, der hinausgeht, bekommt den nächsten (technik/149). */
  private revision = 0

  private readonly contents: Page
  private readonly files: EnvironmentFiles
  private readonly fileWatcher: FileWatcher
  private readonly log: Pick<Logger, 'error'>
  constructor(contents: Page, files: EnvironmentFiles, fileWatcher: FileWatcher, log: Pick<Logger, 'error'>) {
    this.contents = contents
    this.files = files
    this.fileWatcher = fileWatcher
    this.log = log
  }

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
    this.configWatcher?.close()
    this.configCollector?.cancel()
    this.configEnvironment = environmentPath
    const configCollector = collect(
      COLLECT_MS,
      () => {
        if (!this.closed && !this.contents.isDestroyed()) repoConfigListener?.(environmentPath, this.contents)
      },
      { restart: true }
    )
    this.configCollector = configCollector
    this.configWatcher = this.fileWatcher.watch(
      join(environmentPath, ...REPO_CONFIG_PATH.split('/')),
      { depth: 0 },
      changedOn(`${REPO_CONFIG_PATH} in ${environmentPath}`, () => configCollector.touch(), this.log)
    )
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
    this.templateWatchers = [
      watchTemplateFolder(repoTemplatesFolder(environmentPath), changed, this.log, undefined, this.fileWatcher),
      watchLocalTemplates(localFolder, changed, this.fileWatcher, this.log)
    ]
  }

  /** Neuer Wächter für denselben Ordner. Ein unveränderter Stand geht nicht noch einmal ans Fenster. */
  private restart(environmentPath: string, root: string): void {
    this.watcher?.close()
    this.watcher = undefined
    void this.start(environmentPath, root)
  }

  private async start(environmentPath: string, root: string): Promise<void> {
    const key = this.key
    const resolved = await resolveRoot(this.files, environmentPath, root)
    if (this.closed || key !== this.key) return
    // Ohne Basisordner die Stelle, an der er liegen sollte: Entsteht er, meldet der Wächter das.
    // Nicht, wenn sie aus der Umgebung hinausführt: Dort beobachtet die App nichts.
    const watchable = 'path' in resolved || (resolved.problem !== 'invalid' && resolved.problem !== 'outside')
    const target = 'path' in resolved ? resolved.path : watchable ? join(environmentPath, root) : undefined
    if (target) {
      // Feature-Ordner, `issues/` und die Dateien darin.
      this.watcher = this.fileWatcher.watch(
        target,
        { depth: 2 },
        changedOn(target, () => this.schedule(), this.log)
      )
    }
    await this.read()
  }

  schedule(): void {
    if (this.closed) return
    this.changes++
    this.collector.touch()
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
      snapshot = await readWorkflow(this.files, environmentPath, root)
    } catch (error) {
      this.log.error(`Workflow lesen in ${environmentPath}`, error)
      snapshot = { root, problem: 'unreadable', features: [], tickets: [], unreadable: [] }
    }
    this.reading = false
    if (this.closed) return
    // Inzwischen geändert, etwa durch ein eigenes Schreiben: Das nächste Lesen meldet den neuen Stand.
    // Hört das Ändern nicht auf, geht nach `HOLD_MS` trotzdem dieser Stand, damit das Board nicht stehen bleibt.
    const overtaken = changes !== this.changes && Date.now() - this.sentAt < HOLD_MS
    if (key === this.key && !overtaken) {
      if (!sameWorkflow(this.sent, snapshot) && !this.contents.isDestroyed()) {
        this.sent = snapshot
        this.sentAt = Date.now()
        publish(this.contents, workflow.snapshot, { ...snapshot, revision: ++this.revision })
      }
    }
    if (this.stale) {
      this.stale = false
      this.schedule()
    }
  }

  dispose(): void {
    this.closed = true
    this.collector.cancel()
    this.configCollector?.cancel()
    this.watcher?.close()
    this.configWatcher?.close()
    for (const watcher of this.templateWatchers) watcher.close()
  }
}

const watchers = new WindowPart<WorkflowOfWindow>()

/** Das Fenster zeigt den Workflow dieser Umgebung. Der Stand kommt über `workflow.snapshot`. */
export function showWorkflow(
  files: EnvironmentFiles,
  environmentPath: string,
  root: string,
  contents: Page,
  scopeOf: ScopeOf,
  log: Pick<Logger, 'error'>,
  watcher: FileWatcher = fileWatcher
): void {
  watchers.of(scopeOf(contents), () => new WorkflowOfWindow(contents, files, watcher, log)).show(environmentPath, root)
}

/** Nach einem eigenen Schreiben gleich neu lesen, statt auf den Wächter zu warten. */
export function refreshWorkflow(contents: Page, scopeOf: ScopeOf): void {
  watchers.find(scopeOf(contents))?.schedule()
}
