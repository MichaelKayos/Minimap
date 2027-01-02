/**
 * Die Ordner, die der Explorer eines Fensters gerade zeigt: je Ordner ein Abonnement am Tor
 * (`file-watching.ts`, dateien/95). Hier steht nur, was am Fenster hängt: seine Menge aufgeklappter Ordner, der Zähler
 * seiner Stände und das Ende mit ihm.
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { explorer } from '../../shared/contract/explorer'
import { WindowPart, type ScopeOf } from '../page/connection-scope'
import { publish } from '../page/publish'
import type { WindowConnection } from '../ports/connection'
import type { Disposable } from '../ports/disposable'
import type { FileWatching } from '../ports/file-watching'

/**
 * Der Dienst der Umgebung dieses Fensters für den Menschen daran, bis `signal` abbricht; `undefined`, wenn es keine mehr
 * zeigt oder die App endet. Wer fragt, sagt allein die Fensterroute (`windowServices`).
 */
export type FileWatchingOf = (page: WindowConnection, signal: AbortSignal) => FileWatching | undefined

/** Hält den Dienst für ein Fenster, bis `release`. */
export function fileWatchingIn(watchingOf: FileWatchingOf, page: WindowConnection) {
  const ending = new AbortController()
  return { watching: watchingOf(page, ending.signal), release: () => ending.abort() }
}

type FoldersOf = (page: WindowConnection) => Pick<FileWatching, 'folder'>

/** Die Ordner, die ein Fenster gerade zeigt. Sie enden mit ihm. */
class ExplorerOfWindow implements Disposable {
  private readonly shown = new Map<EntryPath, Disposable>()
  private environment?: AbsolutePath
  /**
   * Ein Zähler für alle Ordner des Fensters, nicht je Ordner: So wächst er auch für
   * einen Ordner, der zugeklappt und wieder aufgeklappt wird und dabei neu beginnt (architecture/82).
   */
  private revision = 0

  private readonly watchingOf: FoldersOf
  private readonly contents: WindowConnection
  constructor(watchingOf: FoldersOf, contents: WindowConnection) {
    this.watchingOf = watchingOf
    this.contents = contents
  }

  show(environment: AbsolutePath, folders: readonly EntryPath[]): void {
    if (this.environment !== environment) this.dispose()
    this.environment = environment
    const watching = this.watchingOf(this.contents)
    const wanted = new Set(folders)
    for (const [folder, following] of this.shown) {
      if (wanted.has(folder)) continue
      following.dispose()
      this.shown.delete(folder)
    }
    for (const folder of wanted) {
      if (this.shown.has(folder)) continue
      const following = watching.folder(folder, (listing) =>
        publish(this.contents, explorer.listing, { ...listing, revision: ++this.revision })
      )
      this.shown.set(folder, following)
    }
  }

  dispose(): void {
    for (const following of this.shown.values()) following.dispose()
    this.shown.clear()
    delete this.environment
  }
}

interface ExplorerWatchParts {
  watchingOf: FoldersOf
  scopeOf: ScopeOf
}

/** Die Ordner des Explorers je Fenster: Der Zusammenbau baut das einmal, so teilen zwei Zusammenbauten keinen Teil (architecture/99). */
export function createExplorerWatch({ watchingOf, scopeOf }: ExplorerWatchParts) {
  const explorers = new WindowPart<ExplorerOfWindow>()

  return {
    /**
     * Ab jetzt zeigt das Fenster genau diese Ordner. Für jeden neuen kommt sein
     * Inhalt, danach bei jeder Änderung. Den übrigen folgt es nicht mehr.
     */
    showExplorerFolders(environment: AbsolutePath, folders: readonly EntryPath[], contents: WindowConnection): void {
      explorers.of(scopeOf(contents), () => new ExplorerOfWindow(watchingOf, contents)).show(environment, folders)
    }
  }
}

export type ExplorerWatch = ReturnType<typeof createExplorerWatch>
