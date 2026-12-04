/**
 * Beobachtet je Fenster genau die Ordner, die der Explorer gerade zeigt, jeden
 * ohne seine Unterordner. Mehr wird weder gelesen noch beobachtet, darum bleibt
 * auch `node_modules` flüssig.
 */
import { watch, type FSWatcher } from 'chokidar'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { WebContents } from 'electron'
import { explorer } from '../../shared/contract/explorer'
import { publish } from '../ipc/publish'
import { childPath, type ExplorerListing } from '../../shared/explorer'
import { resolveFolder } from '../folders'
import { timeOperation } from '../../shared/timing'
import { readEntries } from './entries'
import { logError } from '../logger'
import { scopeOf, WindowPart, type Disposable } from '../ipc/window-scope'

/** So lange sammelt die App mindestens Änderungen, bevor sie neu liest. */
const COLLECT_MS = 50
/**
 * Dauert das Lesen lange, wartet die App entsprechend länger. So belegt auch ein
 * riesiger Ordner, in den ständig geschrieben wird, den Hauptprozess nicht ganz.
 */
const PAUSE_PER_READ = 3
/**
 * So oft versucht die App einen Ordner erneut, der sich nicht lesen ließ. Ihn
 * meldet kein Wächter zurück, etwa die Umgebung selbst oder das Ziel eines
 * Verweises.
 */
const RETRY_MS = 2_000

/** Ein gezeigter Ordner eines Fensters. */
class FolderView {
  private watcher?: FSWatcher | undefined
  /** Inode und Pfad des beobachteten Ordners. */
  private watchedKey?: string | undefined
  private timer?: NodeJS.Timeout | undefined
  private retry?: NodeJS.Timeout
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
    private readonly contents: WebContents,
    /** In diesem Ordner ist mit einem Eintrag dieses Namens etwas geschehen. */
    private readonly entryTouched: (folder: string, name: string) => void
  ) {
    void this.read()
  }

  /**
   * Beobachtet den Ordner, der jetzt an dieser Stelle liegt. Wurde er gelöscht
   * und neu angelegt oder zeigt ein Verweis woanders hin, meldet der alte
   * Wächter nichts mehr.
   */
  private async follow(path: string | undefined): Promise<void> {
    const key = path ? `${(await stat(path)).ino}:${path}` : undefined
    if (this.closed || key === this.watchedKey) return
    void this.watcher?.close()
    this.watcher = undefined
    this.watchedKey = key
    if (!path) return
    // `atomic: false`, sonst verschweigt chokidar Dateien wie `.swp`.
    this.watcher = watch(path, {
      depth: 0,
      followSymlinks: false,
      ignoreInitial: true,
      atomic: false
    })
    this.watcher
      // Das rohe Ereignis, nicht `add` und `unlink`: Wird etwa eine Datei rasch
      // durch einen gleichnamigen Ordner ersetzt, meldet chokidar sonst nichts.
      .on('raw', (_event, name) => {
        if (typeof name === 'string') this.entryTouched(this.folder, name)
        this.schedule()
      })
      // Was sich bis hierher geändert hat, hat chokidar nicht gemeldet.
      .on('ready', () => this.schedule())
      .on('error', (error) => logError(`Beobachten von ${path}`, error))
  }

  schedule(): void {
    if (this.closed) return
    // Nicht neu starten: Bei ständigen Änderungen käme sonst nie etwas an.
    this.timer ??= setTimeout(
      () => {
        this.timer = undefined
        void this.read()
      },
      Math.max(COLLECT_MS, PAUSE_PER_READ * this.readMs)
    )
  }

  /** Immer nur einer zur Zeit, damit kein alter Stand den neuen überholt. */
  private async read(): Promise<void> {
    if (this.reading) {
      this.stale = true
      return
    }
    this.reading = true
    clearTimeout(this.retry)
    const startedAt = performance.now()
    const listing: ExplorerListing = { folder: this.folder }
    try {
      // Jedes Mal neu geprüft: Ein Verweis kann inzwischen woanders hinzeigen.
      await timeOperation('explorer.read-folder', async () => {
        const path = await resolveFolder(this.environmentPath, this.folder)
        await this.follow(path)
        if (path) listing.entries = await readEntries(this.environmentPath, path)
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
    if (!listing.entries) this.retry = setTimeout(() => this.schedule(), RETRY_MS)
  }

  close(): void {
    this.closed = true
    clearTimeout(this.timer)
    clearTimeout(this.retry)
    void this.watcher?.close()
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
  contents: WebContents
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
    views.set(folder, new FolderView(environmentPath, folder, contents, entryTouched))
  }
}
