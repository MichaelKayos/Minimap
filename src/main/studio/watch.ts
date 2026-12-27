/**
 * Beobachtet je Fenster die Ablage des Studios im Ordner des Fensters (S8)
 * und die Clickdummies unter `.scratch/`, und meldet jeden neuen Stand als
 * `studio.snapshot` (Rezept `docs/howto/beobachtetes-ding.md`). Die Ablage in
 * Worktrees beobachtet es nicht: Ihre Kopien zählen nicht. Nur die Clickdummies
 * im Worktree der Session eines Prototyps ohne Quelle, damit er seine Quelle
 * bekommt (`adopt.ts`).
 */
import { join } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import { studio } from '../../shared/contract/studio'
import { emptyStudio, type StudioSnapshot } from '../../shared/studio/model'
import { CLICKDUMMY_FILE, CLICKDUMMY_FOLDER, CLICKDUMMY_ROOT } from '../../shared/studio/clickdummy'
import { follow } from '../../shared/util/follow'
import { publish } from '../page/publish'
import { WindowPart, type ScopeOf } from '../page/connection-scope'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatch, FileWatcher, WatchEvent, WatchRule } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'
import type { Connection } from '../ports/connection'
import { createAdoption } from './adopt'
import type { StudioAssignments } from '../ports/studio-profile'
import { STUDIO_FOLDER } from '../../shared/studio/folder'
import { readStudio } from './read'
import type { StudioSources } from './sources'
import { switchesEnvironment } from './environment-switch'

/** So lange sammelt die App Änderungen, bevor sie neu liest. */
const COLLECT_MS = 150
/** So lange darf ein Stand höchstens zurückgehalten werden, während sich ständig etwas ändert. */
const HOLD_MS = 1_000

type Shown = Omit<StudioSnapshot, 'revision'>

/** Ein Stand gleicht dem vorigen, wenn er als Daten gleich ist (klein, selten). */
const sameStudio = (a: Shown, b: Shown): boolean => JSON.stringify(a) === JSON.stringify(b)

interface StudioWatchParts {
  files: EnvironmentFiles
  watcher: FileWatcher
  scopeOf: ScopeOf
  assignments: Pick<StudioAssignments, 'of'>
  /** Der Arbeitsordner der Session eines Prototyps (S12), für seine Quelle aus „Prototyp erstellen“. */
  sources: Pick<StudioSources, 'fileRoot'>
  log: Pick<Logger, 'error'>
}

/** Nur die Clickdummies unter `.scratch/`, nicht der Rest des Ordners. */
const CLICKDUMMIES_RULE: WatchRule = {
  depth: 3,
  keep: [
    { depth: 1, name: CLICKDUMMY_FOLDER },
    { depth: 3, name: CLICKDUMMY_FILE }
  ]
}

class StudioOfWindow implements Disposable {
  private environment: AbsolutePath | undefined
  private watches: FileWatch[] = []
  /** Die `.scratch/` in Worktrees von Sessions, je Ordner. */
  private readonly worktrees = new Map<string, FileWatch>()
  private closed = false
  private readonly snapshot = follow<Shown>({
    read: () => this.read(),
    same: sameStudio,
    publish: (shown, revision) => {
      if (!this.contents.isClosed()) publish(this.contents, studio.snapshot, { ...shown, revision })
    },
    collectMs: COLLECT_MS,
    holdMs: HOLD_MS,
    failed: (error) => this.parts.log.error('Studio melden', error)
  })

  private readonly contents: Connection
  private readonly parts: StudioWatchParts
  private readonly adoption
  constructor(contents: Connection, parts: StudioWatchParts) {
    this.contents = contents
    this.parts = parts
    this.adoption = createAdoption(parts)
  }

  private changed(path: string) {
    return (event: WatchEvent) => {
      if (event.kind === 'error') this.parts.log.error(`Beobachten von ${path}`, event.message)
      else if (event.kind !== 'ready') this.snapshot.touch()
    }
  }

  /** Beobachtet die Clickdummies genau dieser Worktrees. */
  private watchWorktrees(roots: readonly string[]): void {
    for (const [root, watch] of this.worktrees)
      if (!roots.includes(root)) {
        watch.close()
        this.worktrees.delete(root)
      }
    for (const root of roots) {
      if (this.worktrees.has(root)) continue
      const scratch = join(root, CLICKDUMMY_ROOT)
      this.worktrees.set(root, this.parts.watcher.watch(scratch, CLICKDUMMIES_RULE, this.changed(scratch)))
    }
  }

  /** Beobachtet ab jetzt diese Umgebung; dieselbe liest nur neu. */
  show(environment: AbsolutePath): void {
    if (!switchesEnvironment({ closed: this.closed, environment: this.environment }, environment, this.snapshot)) return
    this.environment = environment
    this.adoption.forget()
    this.watchWorktrees([])
    for (const watch of this.watches) watch.close()
    const studioFolder = join(environment, ...STUDIO_FOLDER.split('/'))
    const scratch = join(environment, CLICKDUMMY_ROOT)
    this.watches = [
      this.parts.watcher.watch(studioFolder, { depth: 1 }, this.changed(studioFolder), {
        environment,
        owner: 'studio.prototypes'
      }),
      this.parts.watcher.watch(scratch, CLICKDUMMIES_RULE, this.changed(scratch), {
        environment,
        owner: 'studio.clickdummies'
      })
    ]
    void this.snapshot.refresh()
  }

  /** Nach einem eigenen Schreiben oder einer neuen Zuordnung gleich neu lesen. */
  refresh(): Promise<void> {
    return this.closed ? Promise.resolve() : this.snapshot.now()
  }

  private async read(): Promise<Shown> {
    const environment = this.environment
    if (!environment) return emptyStudio()
    const read = () => readStudio(this.parts.files, environment, this.parts.assignments.of(environment))
    const shown = await read()
    const adopted = await this.adoption.adopt(environment, shown.prototypes)
    if (!this.closed && environment === this.environment) this.watchWorktrees(this.adoption.roots(environment))
    return adopted ? read() : shown
  }

  dispose(): void {
    this.closed = true
    this.snapshot.close()
    for (const watch of this.watches) watch.close()
    this.watches = []
    this.watchWorktrees([])
  }
}

/** Die Wächter des Studios, einer je Fenster; der Zusammenbau baut sie einmal. */
export function createStudioWatch(parts: StudioWatchParts) {
  const windows = new WindowPart<StudioOfWindow>()
  return {
    /** Das Fenster zeigt das Studio dieser Umgebung; der Stand kommt über `studio.snapshot`. */
    show(environment: AbsolutePath, contents: Connection): void {
      windows.of(parts.scopeOf(contents), () => new StudioOfWindow(contents, parts)).show(environment)
    },
    /** Liest für das Fenster gleich neu und wartet, bis der Stand gemeldet ist. */
    refresh(contents: Connection): Promise<void> {
      return windows.find(parts.scopeOf(contents))?.refresh() ?? Promise.resolve()
    }
  }
}
