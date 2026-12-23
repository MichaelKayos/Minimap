/**
 * Beobachtet je Fenster die Designsysteme im Ordner des Fensters
 * (design-systems/03, D5, S8) und meldet jeden neuen Stand als
 * `studioDesignSystems.snapshot` (Rezept `docs/howto/beobachtetes-ding.md`).
 * Ändert jemand eine `DESIGN.md` von außen (eigene, verknüpfte oder die im
 * Worktree der Session), liest es neu und erzeugt die `tokens.css` (D10). Das
 * eigene Schreiben löst keine Schleife aus: Gleicher Text schreibt nichts, ein
 * gleicher Stand wird nicht gemeldet. Neue `DESIGN.md` im Projekt bemerkt es
 * nur im Wurzelordner von selbst, tiefere beim nächsten Lesen.
 *
 * Nach jedem Lesen bringt es die Token-Blöcke der verknüpften Prototypen auf
 * die gültigen Tokens (design-systems/08, D16, D23), ebenso die `tokens.css`
 * neben der Musterseite im Worktree der Session (F12, S12), und meldet, wer auf
 * „Tokens warten“ steht. Darum beobachtet es auch `prototypes/`: Ein neu
 * verknüpfter Prototyp bekommt seinen Block gleich (D28).
 */
import { join } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import { studioDesignSystems } from '../../shared/contract/studio-design-systems'
import { DESIGN_FILE, LINK_FILE, PREVIEW_FILE, TOKENS_FILE } from '../../shared/studio/design-system'
import { emptyDesignSystems, type DesignSystemsSnapshot } from '../../shared/studio/design-systems-model'
import { follow } from '../../shared/util/follow'
import { publish } from '../page/publish'
import { WindowPart, type ScopeOf } from '../page/connection-scope'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatch, FileWatcher, WatchEvent, WatchRule } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'
import type { Connection } from '../ports/connection'
import { DESIGN_SETTINGS_FILE, readDesignSettings } from './design-systems-default'
import { findUnsetDesignFiles } from './design-systems-discover'
import { readDesignSystems, writeTokens, type WorktreeOf } from './design-systems-read'
import { STUDIO_FOLDER } from '../../shared/studio/folder'
import { tokensById, type TokenBlocks } from './token-blocks'
import { switchesEnvironment } from './environment-switch'

/** So lange sammelt die App Änderungen, bevor sie neu liest. */
const DESIGN_SYSTEMS_COLLECT_MS = 150
const HOLD_MS = 1_000

type Shown = Omit<DesignSystemsSnapshot, 'revision'>

const same = (a: Shown, b: Shown): boolean => JSON.stringify(a) === JSON.stringify(b)

const settingsName = DESIGN_SETTINGS_FILE.split('/').at(-1)!
const folderName = 'design-systems'

/**
 * Unter `.minimap/studio/`: die Einstellung, je Ordner `ds-<id>` seine Dateien
 * und die Dateien der Prototypen (ihre Verknüpfung, D11), sonst nichts.
 */
export const DESIGN_SYSTEMS_RULE: WatchRule = {
  depth: 2,
  keep: [
    { depth: 0, name: folderName },
    { depth: 0, name: settingsName },
    { depth: 0, name: 'prototypes' },
    ...[DESIGN_FILE, LINK_FILE, PREVIEW_FILE, TOKENS_FILE].map((name) => ({ depth: 2, name }))
  ]
}

/** Im Wurzelordner nur eine `DESIGN.md` („nicht eingerichtet“, D13). */
const ROOT_DESIGN_RULE: WatchRule = { depth: 0, keep: [{ depth: 0, name: DESIGN_FILE }] }

interface DesignSystemsWatchParts {
  files: EnvironmentFiles
  watcher: FileWatcher
  scopeOf: ScopeOf
  /** Der Worktree der Session eines Designsystems (D22); ohne Zuordnung `undefined`. */
  worktreeOf: WorktreeOf
  /** Die Token-Blöcke der verknüpften Prototypen (design-systems/08). */
  tokenBlocks: Pick<TokenBlocks, 'sync' | 'forgetEnvironment'>
  log: Pick<Logger, 'error'>
}

class DesignSystemsOfWindow implements Disposable {
  private environment: AbsolutePath | undefined
  private watches: FileWatch[] = []
  /** Die Dateien außerhalb der Ordner: verknüpfte `DESIGN.md` und die in Worktrees, je Pfad. */
  private readonly outside = new Map<string, FileWatch>()
  private closed = false
  private readonly snapshot = follow<Shown>({
    read: () => this.read(),
    same,
    publish: (shown, revision) => {
      if (!this.contents.isClosed()) publish(this.contents, studioDesignSystems.snapshot, { ...shown, revision })
    },
    collectMs: DESIGN_SYSTEMS_COLLECT_MS,
    holdMs: HOLD_MS,
    failed: (error) => this.parts.log.error('Designsysteme melden', error)
  })

  private readonly contents: Connection
  private readonly parts: DesignSystemsWatchParts
  /** Das Fenster zeigt `environment` nicht mehr (Wechsel oder geschlossen). */
  private readonly left: (environment: AbsolutePath) => void
  constructor(contents: Connection, parts: DesignSystemsWatchParts, left: (environment: AbsolutePath) => void) {
    this.contents = contents
    this.parts = parts
    this.left = left
  }

  /** Zeigt das Fenster noch diese Umgebung? */
  shows(environment: AbsolutePath): boolean {
    return !this.closed && this.environment === environment
  }

  private changed(path: string) {
    return (event: WatchEvent) => {
      if (event.kind === 'error') this.parts.log.error(`Beobachten von ${path}`, event.message)
      else if (event.kind !== 'ready') this.snapshot.touch()
    }
  }

  /** Beobachtet genau diese Dateien außerhalb der Ordner. */
  private watchOutside(paths: readonly string[]): void {
    for (const [path, watch] of this.outside)
      if (!paths.includes(path)) {
        watch.close()
        this.outside.delete(path)
      }
    for (const path of paths)
      if (!this.outside.has(path))
        this.outside.set(path, this.parts.watcher.watch(path, { depth: 0 }, this.changed(path)))
  }

  show(environment: AbsolutePath): void {
    if (!switchesEnvironment({ closed: this.closed, environment: this.environment }, environment, this.snapshot)) return
    const previous = this.environment
    this.environment = environment
    if (previous) this.left(previous)
    this.watchOutside([])
    for (const watch of this.watches) watch.close()
    const studio = join(environment, ...STUDIO_FOLDER.split('/'))
    this.watches = [
      this.parts.watcher.watch(studio, DESIGN_SYSTEMS_RULE, this.changed(studio), {
        environment,
        owner: 'studio.design-systems'
      }),
      this.parts.watcher.watch(environment, ROOT_DESIGN_RULE, this.changed(environment), {
        environment,
        owner: 'studio.design-systems'
      })
    ]
    void this.snapshot.refresh()
  }

  refresh(): Promise<void> {
    return this.closed ? Promise.resolve() : this.snapshot.now()
  }

  /** Liest neu, wenn das Fenster diese Umgebung zeigt. `false`: Das Fenster ist zu. */
  touchIf(environment: AbsolutePath): boolean {
    if (this.shows(environment)) this.snapshot.touch()
    return !this.closed
  }

  private async read(): Promise<Shown> {
    const environment = this.environment
    if (!environment) return emptyDesignSystems()
    const { files } = this.parts
    const read = await readDesignSystems(this.parts, environment)
    // Nach dem Schließen oder Wechseln schreibt ein laufendes Lesen nichts mehr.
    if (!this.shows(environment)) return emptyDesignSystems()
    await writeTokens(files, environment, read.tokens)
    if (!this.shows(environment)) return emptyDesignSystems()
    const worktreeTokens = tokensById(read.worktreeTokens)
    const tokensWaiting = await this.parts.tokenBlocks.sync(environment, tokensById(read.tokens), worktreeTokens)
    if (!this.shows(environment)) {
      this.left(environment)
      return emptyDesignSystems()
    }
    const linked = new Set(read.systems.flatMap(({ linkedFile }) => (linkedFile ? [linkedFile] : [])))
    const unset = await findUnsetDesignFiles(files, environment, linked)
    if (this.shows(environment)) this.watchOutside(read.watched)
    return { ...(await readDesignSettings(files, environment)), systems: read.systems, unset, tokensWaiting }
  }

  dispose(): void {
    this.closed = true
    this.snapshot.close()
    for (const watch of this.watches) watch.close()
    this.watches = []
    this.watchOutside([])
    if (this.environment) this.left(this.environment)
  }
}

/** Die Wächter der Designsysteme, einer je Fenster. */
export function createDesignSystemsWatch(parts: DesignSystemsWatchParts) {
  const windows = new WindowPart<DesignSystemsOfWindow>()
  /** Die Fenster, die schon einmal Designsysteme zeigten; geschlossene fallen beim nächsten `touch` weg. */
  const shown = new Set<DesignSystemsOfWindow>()
  /** Zeigt kein Fenster mehr die Umgebung, sieht niemand mehr nach ihren wartenden Token-Blöcken. */
  const left = (environment: AbsolutePath): void => {
    for (const window of shown) if (window.shows(environment)) return
    parts.tokenBlocks.forgetEnvironment(environment)
  }
  return {
    /** Das Fenster zeigt die Designsysteme dieser Umgebung; der Stand kommt über `studioDesignSystems.snapshot`. */
    show(environment: AbsolutePath, contents: Connection): void {
      const window = windows.of(parts.scopeOf(contents), () => new DesignSystemsOfWindow(contents, parts, left))
      shown.add(window)
      window.show(environment)
    },
    /** Jedes Fenster dieser Umgebung liest neu, etwa nachdem ein Token-Block geschrieben wurde. */
    touch(environment: AbsolutePath): void {
      for (const window of shown) if (!window.touchIf(environment)) shown.delete(window)
    },
    /** Liest für das Fenster gleich neu und wartet, bis der Stand gemeldet ist. */
    refresh(contents: Connection): Promise<void> {
      return windows.find(parts.scopeOf(contents))?.refresh() ?? Promise.resolve()
    }
  }
}
