/**
 * Beobachtet je Fenster die Rückmeldungen unter `.minimap/studio/notes/` im
 * Ordner des Fensters (design-studio/15, S8) und meldet jeden neuen Stand als
 * `studioNotes.snapshot` (Rezept `docs/howto/beobachtetes-ding.md`). Tiefe 0,
 * gesammelt wird etwa 200 ms; es zählen nur Namen nach dem ID-Muster, Temp-Dateien
 * der App (`.<name>.minimap-<hex>.tmp`) und von Editoren (`~`, `.tmp~`) nicht.
 */
import { basename, join } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import { studioNotes } from '../../shared/contract/studio-notes'
import { NOTE_FILE } from '../../shared/studio/note'
import { follow } from '../../shared/util/follow'
import { publish } from '../page/publish'
import { WindowPart, type ScopeOf } from '../page/connection-scope'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatch, FileWatcher, WatchEvent } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'
import type { Connection } from '../ports/connection'
import { createNotesReader, NOTES_FOLDER, type ReadNotes } from './notes'
import { switchesEnvironment } from './environment-switch'

/** So lange sammelt die App Änderungen, bevor sie neu liest (Spike 07 §3.3: jede Speicherart in einem Lesen). */
export const NOTES_COLLECT_MS = 200
const HOLD_MS = 1_000

/** Zählt ein Ereignis an diesem Pfad? Nur Rückmeldungen nach dem ID-Muster und der Ordner selbst. */
export function countsForNotes(folder: string, path: string): boolean {
  return path === folder || NOTE_FILE.test(basename(path))
}

const sameNotes = (a: ReadNotes, b: ReadNotes): boolean => JSON.stringify(a) === JSON.stringify(b)

interface NotesWatchParts {
  files: EnvironmentFiles
  watcher: FileWatcher
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
  /** Wartet zwischen zwei Leseversuchen; im Test sofort. */
  wait?: (ms: number) => Promise<void>
}

class NotesOfWindow implements Disposable {
  private environment: AbsolutePath | undefined
  private watch: FileWatch | undefined
  private closed = false
  private readonly reader: ReturnType<typeof createNotesReader>
  private readonly snapshot = follow<ReadNotes>({
    read: () => this.read(),
    same: sameNotes,
    publish: (shown, revision) => {
      if (!this.contents.isClosed()) publish(this.contents, studioNotes.snapshot, { ...shown, revision })
    },
    collectMs: NOTES_COLLECT_MS,
    holdMs: HOLD_MS,
    failed: (error) => this.parts.log.error('Rückmeldungen melden', error)
  })

  private readonly contents: Connection
  private readonly parts: NotesWatchParts
  constructor(contents: Connection, parts: NotesWatchParts) {
    this.contents = contents
    this.parts = parts
    this.reader = createNotesReader({ files: parts.files, ...(parts.wait && { wait: parts.wait }) })
  }

  show(environment: AbsolutePath): void {
    if (!switchesEnvironment({ closed: this.closed, environment: this.environment }, environment, this.snapshot)) return
    this.environment = environment
    this.watch?.close()
    const folder = join(environment, ...NOTES_FOLDER.split('/'))
    this.watch = this.parts.watcher.watch(
      folder,
      { depth: 0 },
      (event: WatchEvent) => {
        if (event.kind === 'error') this.parts.log.error(`Beobachten von ${folder}`, event.message)
        else if (event.kind === 'rescan' || (event.kind === 'touched' && countsForNotes(folder, event.path)))
          this.snapshot.touch()
      },
      { environment, owner: 'studio.notes' }
    )
    void this.snapshot.refresh()
  }

  refresh(): Promise<void> {
    return this.closed ? Promise.resolve() : this.snapshot.now()
  }

  private async read(): Promise<ReadNotes> {
    const environment = this.environment
    if (!environment) return { notes: [], problems: [] }
    return this.reader.read(environment)
  }

  dispose(): void {
    this.closed = true
    this.snapshot.close()
    this.watch?.close()
    this.watch = undefined
  }
}

/** Die Wächter der Rückmeldungen, einer je Fenster. */
export function createNotesWatch(parts: NotesWatchParts) {
  const windows = new WindowPart<NotesOfWindow>()
  const ofWindow = (contents: Connection) =>
    windows.of(parts.scopeOf(contents), () => new NotesOfWindow(contents, parts))
  return {
    show: (environment: AbsolutePath, contents: Connection): void => ofWindow(contents).show(environment),
    async refresh(contents: Connection): Promise<void> {
      await windows.find(parts.scopeOf(contents))?.refresh()
    }
  }
}
