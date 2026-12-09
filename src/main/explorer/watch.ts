/**
 * Beobachtet je Fenster genau die Ordner, die der Explorer gerade zeigt, jeden
 * ohne seine Unterordner. Mehr wird weder gelesen noch beobachtet, darum bleibt
 * auch `node_modules` flüssig.
 */
import { basename, dirname, join } from 'node:path'
import type { FileWatch, FileWatcher } from '../ports/file-watcher'
import type { Page } from '../ports/page'
import { fileWatcher } from '../adapters/chokidar/file-watcher'
import { collect } from '../../shared/collect'
import { explorer } from '../../shared/contract/explorer'
import { publish } from '../ipc/publish'
import { childPath, type ExplorerListing } from '../../shared/explorer'
import { resolveFolder } from '../folders'
import { timeOperation } from '../../shared/timing'
import { readEntries, statOfEntry } from './entries'
import { logError } from '../logger'
import { scopeOf, WindowPart, type Disposable } from '../ipc/window-scope'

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
  /** Inode und Pfad des beobachteten Ordners. */
  private watchedKey?: string | undefined
  /** Nicht neu starten: Bei ständigen Änderungen käme sonst nie etwas an. */
  private readonly collector = collect(
    () => Math.max(COLLECT_MS, PAUSE_PER_READ * this.readMs),
    () => void this.read()
  )
  private reading = false
  /** Während des Lesens hat sich vielleicht noch etwas geändert. */
  private stale = false
  private closed = false
  private readMs = 0
  /** Der zuletzt gemeldete Stand. */
  private sentState?: string

  constructor(
    private readonly environmentPath: string,
    private readonly folder: string,
    private readonly contents: Page,
    /** In diesem Ordner ist mit einem Eintrag dieses Namens etwas geschehen. */
    private readonly entryTouched: (folder: string, name: string) => void,
    private readonly files: FileWatcher
  ) {
    void this.read()
  }

  /**
   * Beobachtet den Ordner, der jetzt an dieser Stelle liegt. Wurde er gelöscht
   * und neu angelegt oder zeigt ein Verweis woanders hin, meldet der alte
   * Wächter nichts mehr. Ließ er sich nicht auflösen, beobachtet die App die
   * Stelle, an der er liegen sollte: Entsteht er dort, meldet der Wächter das.
   */
  private async follow(path: string | undefined): Promise<void> {
    const target = path ?? join(this.environmentPath, this.folder)
    const found = path ? await statOfEntry(this.environmentPath, this.folder) : undefined
    const key = path && found && !('reason' in found) ? `${found.identity}:${path}` : `?:${target}`
    if (this.closed || key === this.watchedKey) return
    this.watcher?.close()
    this.watchedKey = key
    this.watcher = this.files.watch(target, { depth: 0 }, (event) => {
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
        case 'error':
          logError(`Beobachten von ${target}`, event.message)
          break
      }
    })
  }

  schedule(): void {
    if (this.closed) return
    this.collector.touch()
  }

  /** Immer nur einer zur Zeit, damit kein alter Stand den neuen überholt. */
  private async read(): Promise<void> {
    if (this.reading) {
      this.stale = true
      return
    }
    this.reading = true
    const startedAt = performance.now()
    const listing: ExplorerListing = { folder: this.folder }
    try {
      // Jedes Mal neu geprüft: Ein Verweis kann inzwischen woanders hinzeigen.
      await timeOperation('explorer.read-folder', async () => {
        const path = await resolveFolder(this.environmentPath, this.folder)
        await this.follow(path)
        if (path) listing.entries = await readEntries(this.environmentPath, this.folder)
      })
    } catch (error) {
      // Bei den weiteren Versuchen nicht jedes Mal.
      if (!this.sentState) {
        logError(`Lesen von ${join(this.environmentPath, this.folder)}`, error)
      }
    }
    this.readMs = performance.now() - startedAt
    this.reading = false
    if (this.closed) return
    const state = JSON.stringify(listing)
    if (state !== this.sentState) {
      this.sentState = state
      publish(this.contents, explorer.listing, listing)
    }
    if (this.stale) {
      this.stale = false
      this.schedule()
    }
  }

  close(): void {
    this.closed = true
    this.collector.cancel()
    this.watcher?.close()
  }
}

/** Die Ordner, die ein Fenster gerade zeigt. Sie enden mit ihm. */
class ExplorerOfWindow implements Disposable {
  readonly views = new Map<string, FolderView>()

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
  environmentPath: string,
  folders: readonly string[],
  contents: Page,
  watcher: FileWatcher = fileWatcher
): void {
  const { views } = explorers.of(scopeOf(contents), () => new ExplorerOfWindow())
  // Auch die Ordner darunter können damit andere sein.
  const entryTouched = (folder: string, name: string): void => {
    const touched = childPath(folder, name)
    for (const [shown, view] of views) {
      if (shown === touched || shown.startsWith(`${touched}/`)) view.schedule()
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
    views.set(folder, new FolderView(environmentPath, folder, contents, entryTouched, watcher))
  }
}
