/**
 * Beobachtet je Fenster genau die Ordner, die der Explorer gerade zeigt, jeden
 * ohne seine Unterordner. Mehr wird weder gelesen noch beobachtet, darum bleibt
 * auch `node_modules` flüssig.
 */
import { basename, dirname, join } from 'node:path'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatch, FileWatcher } from '../ports/file-watcher'
import type { Page } from '../ports/page'
import { fileWatcher } from '../adapters/chokidar/file-watcher'
import { collect } from '../../shared/util/collect'
import { explorer } from '../../shared/contract/explorer'
import { publish } from '../page/publish'
import { childPath, sameListing, type ExplorerListing } from '../../shared/explorer'
import { resolveFolder } from '../environment/folders'
import { timeOperation } from '../../shared/util/timing'
import { readEntries } from './entries'
import type { Logger } from '../ports/logger'
import type { Disposable } from '../ports/disposable'
import { WindowPart, type ScopeOf } from '../page/window-scope'

/** So lange sammelt die App mindestens Änderungen, bevor sie neu liest. */
const COLLECT_MS = 50
/**
 * Dauert das Lesen lange, wartet die App entsprechend länger. So belegt auch ein
 * riesiger Ordner, in den ständig geschrieben wird, den Hauptprozess nicht ganz.
 */
const PAUSE_PER_READ = 3

/** Ein gezeigter Ordner eines Fensters. */
class FolderView {
  private watcher?: FileWatch | undefined
  /** Nicht neu starten: Bei ständigen Änderungen käme sonst nie etwas an. */
  private readonly collector = collect(
    () => Math.max(COLLECT_MS, PAUSE_PER_READ * this.readMs),
    () => void this.read()
  )
  /** Bündelt die Meldungen aus dem Ordner darüber: Ein Schwall führt zu einer Prüfung. */
  private readonly reattachCollector = collect(COLLECT_MS, () => void this.reattachIfReplaced())
  /** Woran der Ordner zuletzt erkannt wurde, an dem der Wächter hängt. */
  private attachedTo: Promise<string>
  private reading = false
  /** Während des Lesens hat sich vielleicht noch etwas geändert. */
  private stale = false
  private closed = false
  private readMs = 0
  /** Der zuletzt gemeldete Stand. */
  private sent?: Omit<ExplorerListing, 'revision'>

  private readonly files: EnvironmentFiles
  private readonly environmentPath: string
  private readonly folder: string
  private readonly contents: Page
  /** In diesem Ordner ist mit einem Eintrag dieses Namens etwas geschehen. */
  private readonly entryTouched: (folder: string, name: string) => void
  /** Der nächste Zähler eines Stands, den das Fenster bekommt (technik/149). */
  private readonly nextRevision: () => number
  private readonly fileWatcher: FileWatcher
  private readonly log: Pick<Logger, 'error'>
  constructor(
    files: EnvironmentFiles,
    environmentPath: string,
    folder: string,
    contents: Page,
    /** In diesem Ordner ist mit einem Eintrag dieses Namens etwas geschehen. */
    entryTouched: (folder: string, name: string) => void,
    /** Der nächste Zähler eines Stands, den das Fenster bekommt (technik/149). */
    nextRevision: () => number,
    fileWatcher: FileWatcher,
    log: Pick<Logger, 'error'>
  ) {
    this.files = files
    this.environmentPath = environmentPath
    this.folder = folder
    this.contents = contents
    this.entryTouched = entryTouched
    this.nextRevision = nextRevision
    this.fileWatcher = fileWatcher
    this.log = log

    this.attachedTo = this.identity()
    this.attach()
    void this.read()
  }

  /** Wohin der Ordner heute zeigt: der aufgelöste Pfad und seine Kennung (dev/ino). */
  private async identity(): Promise<string> {
    try {
      const path = await resolveFolder(this.files, this.environmentPath, this.folder)
      if (!path) return ''
      const stat = await this.files.stat(this.environmentPath, this.folder)
      return 'identity' in stat ? `${path}|${stat.identity}` : ''
    } catch {
      return ''
    }
  }

  /**
   * Beobachtet die Stelle des Ordners. Fehlt er, wird er gelöscht und neu
   * angelegt oder ersetzt, folgt ihm der Wächter (Port `FileWatcher`).
   */
  private attach(): void {
    const target = join(this.environmentPath, this.folder)
    this.watcher = this.fileWatcher.watch(target, { depth: 0 }, (event) => {
      switch (event.kind) {
        case 'touched':
          if (dirname(event.path) === target) this.entryTouched(this.folder, basename(event.path))
          this.schedule()
          break
        // Was sich bis hierher geändert hat, hat der Wächter nicht gemeldet.
        case 'ready':
        case 'rescan':
          this.schedule()
          break
        // Der Wächter hängt danach selbst neu an und meldet `rescan`.
        case 'error':
          this.log.error(`Beobachten von ${target}`, event.message)
          break
      }
    })
  }

  schedule(): void {
    if (this.closed) return
    this.collector.touch()
  }

  /**
   * Im Ordner darüber hat sich der Eintrag dieses Ordners (oder eines darüber)
   * geändert. Zeigt ein Verweis nun woanders hin, merkt das der Wächter nicht
   * von selbst. Die Meldungen sammelt `reattachCollector`; angehängt wird nur,
   * wenn der Ordner ein anderer geworden ist (dateien/30).
   */
  reattach(): void {
    if (this.closed) return
    this.reattachCollector.touch()
  }

  private async reattachIfReplaced(): Promise<void> {
    const before = await this.attachedTo
    this.attachedTo = this.identity()
    const now = await this.attachedTo
    if (this.closed) return
    if (now !== before) {
      this.watcher?.close()
      this.attach()
    }
    this.schedule()
  }

  /** Immer nur einer zur Zeit, damit kein alter Stand den neuen überholt. */
  private async read(): Promise<void> {
    if (this.reading) {
      this.stale = true
      return
    }
    this.reading = true
    const startedAt = performance.now()
    const listing: Omit<ExplorerListing, 'revision'> = { folder: this.folder }
    try {
      // Jedes Mal neu geprüft: Ein Verweis kann inzwischen woanders hinzeigen.
      await timeOperation('explorer.read-folder', async () => {
        const path = await resolveFolder(this.files, this.environmentPath, this.folder)
        if (path) listing.entries = await readEntries(this.files, this.environmentPath, this.folder)
      })
    } catch (error) {
      // Bei den weiteren Versuchen nicht jedes Mal.
      if (!this.sent) {
        this.log.error(`Lesen von ${join(this.environmentPath, this.folder)}`, error)
      }
    }
    this.readMs = performance.now() - startedAt
    this.reading = false
    if (this.closed) return
    if (!this.sent || !sameListing(this.sent, listing)) {
      this.sent = listing
      publish(this.contents, explorer.listing, { ...listing, revision: this.nextRevision() })
    }
    if (this.stale) {
      this.stale = false
      this.schedule()
    }
  }

  close(): void {
    this.closed = true
    this.collector.cancel()
    this.reattachCollector.cancel()
    this.watcher?.close()
  }
}

/** Die Ordner, die ein Fenster gerade zeigt. Sie enden mit ihm. */
class ExplorerOfWindow implements Disposable {
  readonly views = new Map<string, FolderView>()
  /**
   * Ein Zähler für alle Ordner des Fensters, nicht je Ordner: So wächst er auch für
   * einen Ordner, der zugeklappt und wieder aufgeklappt wird und dabei neu beginnt.
   */
  private revision = 0

  readonly nextRevision = (): number => ++this.revision

  dispose(): void {
    for (const view of this.views.values()) view.close()
    this.views.clear()
  }
}

const explorers = new WindowPart<ExplorerOfWindow>()

/**
 * Ab jetzt zeigt das Fenster genau diese Ordner. Für jeden neuen kommt sein
 * Inhalt, danach bei jeder Änderung. Die übrigen beobachtet die App nicht mehr.
 */
export function showExplorerFolders(
  files: EnvironmentFiles,
  environmentPath: string,
  folders: readonly string[],
  contents: Page,
  scopeOf: ScopeOf,
  log: Pick<Logger, 'error'>,
  watcher: FileWatcher = fileWatcher
): void {
  const { views, nextRevision } = explorers.of(scopeOf(contents), () => new ExplorerOfWindow())
  // Auch die Ordner darunter können damit andere sein.
  const entryTouched = (folder: string, name: string): void => {
    const touched = childPath(folder, name)
    for (const [shown, view] of views) {
      if (shown === touched || shown.startsWith(`${touched}/`)) view.reattach()
    }
  }
  const wanted = new Set(folders)
  for (const [folder, view] of views) {
    if (wanted.has(folder)) continue
    view.close()
    views.delete(folder)
  }
  for (const folder of wanted) {
    if (views.has(folder)) continue
    views.set(
      folder,
      new FolderView(files, environmentPath, folder, contents, entryTouched, nextRevision, watcher, log)
    )
  }
}
