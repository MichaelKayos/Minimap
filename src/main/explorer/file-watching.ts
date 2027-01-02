/**
 * Der Dienst hinter dem Port „Ordnern und Dateien einer Umgebung folgen“ (`ports/file-watching.ts`, dateien/95). Beobachtet
 * wird genau, wonach ein Abonnent fragt, ein Ordner ohne seine Unterordner; darum bleibt auch `node_modules` flüssig.
 * Abonnenten desselben Ordners teilen sich einen Wächter; gelesen wird je Abonnent mit seiner Sicht, damit niemand die
 * eines anderen bekommt (agenten-zugriff/65).
 */
import { basename, dirname, join } from 'node:path'
import { isOwner } from '../../shared/agent-api/caller'
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { sameListing, type ExplorerEntry } from '../../shared/explorer'
import { collect } from '../../shared/util/collect'
import { follow } from '../../shared/util/follow'
import { timeOperation } from '../../shared/util/timing'
import { resolveFolder } from '../environment'
import { createStateSource } from '../page/state-source'
import { projectFileView } from '../ports/data-folder'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { ServiceViewer, SharedService } from '../ports/environment-services'
import type { FileWatch, FileWatcher } from '../ports/file-watcher'
import type { FileWatching, FolderListing } from '../ports/file-watching'
import type { Logger } from '../ports/logger'
import { readEntries } from './entries'
import { watchPreview } from './preview-watch'

/** So lange sammelt die App mindestens Änderungen, bevor sie neu liest. */
const COLLECT_MS = 50
/**
 * Dauert das Lesen lange, wartet die App entsprechend länger. So belegt auch ein
 * riesiger Ordner, in den ständig geschrieben wird, den Hauptprozess nicht ganz.
 */
const PAUSE_PER_READ = 3

export interface FileWatchingParts {
  files: EnvironmentFiles
  watcher: FileWatcher
  log: Pick<Logger, 'error'>
}

/** Ein beobachteter Ordner mit allen, die ihm folgen. */
class WatchedFolder {
  /** Hier hat sich etwas getan: Wer folgt, liest neu. */
  private readonly touched = createStateSource<[]>()
  private readers = 0
  private watcher?: FileWatch
  /** Bündelt die Meldungen aus dem Ordner darüber: Ein Schwall führt zu einer Prüfung. */
  private readonly reattachCollector = collect(COLLECT_MS, () => void this.reattachIfReplaced())
  /** Woran der Ordner zuletzt erkannt wurde, an dem der Wächter hängt. */
  private attachedTo: Promise<string>
  private closed = false

  private readonly parts: FileWatchingParts
  private readonly environment: AbsolutePath
  private readonly folder: EntryPath
  private readonly entryTouched: (folder: EntryPath, name: string) => void
  constructor(
    parts: FileWatchingParts,
    environment: AbsolutePath,
    folder: EntryPath,
    /** In diesem Ordner ist mit einem Eintrag dieses Namens etwas geschehen. */
    entryTouched: (folder: EntryPath, name: string) => void
  ) {
    this.parts = parts
    this.environment = environment
    this.folder = folder
    this.entryTouched = entryTouched
    this.attachedTo = this.identity()
    this.attach()
  }

  /** Wohin der Ordner heute zeigt: der aufgelöste Pfad und seine Kennung (dev/ino). */
  private async identity(): Promise<string> {
    const { files } = this.parts
    try {
      const path = await resolveFolder(files, this.environment, this.folder)
      if (!path) return ''
      const stat = await files.stat(this.environment, this.folder)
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
    const target = join(this.environment, this.folder)
    this.watcher = this.parts.watcher.watch(
      target,
      { depth: 0 },
      (event) => {
        switch (event.kind) {
          case 'touched':
            if (dirname(event.path) === target) this.entryTouched(this.folder, basename(event.path))
            this.changed()
            break
          // Was sich bis hierher geändert hat, hat der Wächter nicht gemeldet.
          case 'ready':
          case 'rescan':
            this.changed()
            break
          // Der Wächter hängt danach selbst neu an und meldet `rescan`.
          case 'error':
            this.parts.log.error(`Beobachten von ${target}`, event.message)
            break
        }
      },
      { environment: this.environment, owner: 'explorer' }
    )
  }

  private changed(): void {
    if (this.closed) return
    this.touched.emit()
  }

  /**
   * Im Ordner darüber hat sich der Eintrag dieses Ordners (oder eines darüber)
   * geändert. Zeigt ein Verweis nun woanders hin, merkt das der Wächter nicht
   * von selbst. Die Meldungen sammelt `reattachCollector`; angehängt wird nur,
   * wenn der Ordner ein anderer geworden ist (dateien/30).
   */
  reattach(): void {
    if (!this.closed) this.reattachCollector.touch()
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
    this.changed()
  }

  /** Meldet `changed`, bis das Ergebnis endet; mit dem letzten Leser endet auch der Wächter. */
  follow(changed: () => void, last: () => void): Disposable {
    const following = this.touched.on(changed)
    this.readers += 1
    return {
      dispose: () => {
        following.dispose()
        this.readers -= 1
        if (this.readers > 0) return
        this.close()
        last()
      }
    }
  }

  private close(): void {
    this.closed = true
    this.reattachCollector.cancel()
    this.watcher?.close()
  }
}

/**
 * Was `caller` von den Einträgen eines Ordners sieht: nichts, was in Minimaps Datenordner liegt oder als Verweis dorthin
 * führt, auch nicht den Namen (agenten-zugriff/65). Für den Besitzer alles.
 */
async function visibleTo(
  caller: ServiceViewer,
  { dataFolder }: Pick<EnvironmentFiles, 'dataFolder'>,
  path: string,
  entries: ExplorerEntry[]
): Promise<ExplorerEntry[]> {
  if (!dataFolder || isOwner(caller)) return entries
  const shut = await dataFolder.closedUnder(path, caller)
  // Wohin ein Verweis führt, sagt nur der Blick auf ihn selbst.
  const closed = await Promise.all(
    entries.map(({ name, link }) => shut(name) || (link !== undefined && dataFolder.closed(join(path, name), caller)))
  )
  return entries.filter((_entry, index) => !closed[index])
}

/** Wer folgt, mit seiner Sicht auf die Dateien. */
interface Reader extends Pick<FileWatchingParts, 'files' | 'log'> {
  caller: ServiceViewer
}

/** Folgt dem Inhalt eines Ordners mit der Sicht des Abonnenten; `changed` liest neu. */
function folderReader(
  { files, log, caller }: Reader,
  environment: AbsolutePath,
  folder: EntryPath,
  on: (listing: FolderListing) => void
) {
  /** Ob schon ein Stand hinausging: Fehler beim Lesen stehen nur davor im Protokoll. */
  let published = false
  const listing = follow<FolderListing>({
    async read() {
      const found: FolderListing = { folder }
      try {
        // Jedes Mal neu geprüft: Ein Verweis kann inzwischen woanders hinzeigen.
        await timeOperation('explorer.read-folder', async () => {
          const path = await resolveFolder(files, environment, folder)
          if (path) found.entries = await visibleTo(caller, files, path, await readEntries(files, environment, folder))
        })
      } catch (error) {
        // Bei den weiteren Versuchen nicht jedes Mal.
        if (!published) log.error(`Lesen von ${join(environment, folder)}`, error)
      }
      return found
    },
    same: sameListing,
    publish: (value) => {
      published = true
      on(value)
    },
    collectMs: COLLECT_MS,
    pausePerRead: PAUSE_PER_READ,
    failed: (error) => log.error(`Ordner ${join(environment, folder)}`, error)
  })
  void listing.refresh()
  return { changed: () => listing.touch(), close: () => listing.close() }
}

/** Ein Abonnement nach dem Ende der Umgebung: Es hält nichts. */
const nothing: Disposable = { dispose() {} }

export const createFileWatchings =
  (parts: FileWatchingParts) =>
  (environment: AbsolutePath): SharedService<FileWatching> => {
    const folders = new Map<EntryPath, WatchedFolder>()
    /** Alles, was gerade läuft: Es endet mit der Umgebung. */
    const following = new Set<Disposable>()
    const lifetime = new AbortController()

    /** Auch die Ordner darunter können damit andere sein. */
    const entryTouched = (folder: EntryPath, name: string): void => {
      const touched = childEntry(folder, name)
      if (touched === undefined) return
      for (const [shown, watched] of folders)
        if (shown === touched || shown.startsWith(`${touched}/`)) watched.reattach()
    }
    const held = (one: Disposable): Disposable => {
      following.add(one)
      return {
        dispose() {
          if (following.delete(one)) one.dispose()
        }
      }
    }

    return {
      for(caller) {
        const seen: Reader = { files: projectFileView(parts.files, caller), log: parts.log, caller }
        return {
          ended: lifetime.signal,
          folder(folder, on) {
            if (lifetime.signal.aborted) return nothing
            const watched = folders.get(folder) ?? new WatchedFolder(parts, environment, folder, entryTouched)
            folders.set(folder, watched)
            const reader = folderReader(seen, environment, folder, on)
            const touched = watched.follow(reader.changed, () => folders.delete(folder))
            return held({
              dispose() {
                reader.close()
                touched.dispose()
              }
            })
          },
          file(entry, on, folder = environment) {
            if (lifetime.signal.aborted) return nothing
            return held({ dispose: watchPreview(seen.files, folder, entry, on, seen.log) })
          }
        }
      },
      dispose() {
        lifetime.abort()
        for (const one of [...following]) one.dispose()
        following.clear()
      }
    }
  }
