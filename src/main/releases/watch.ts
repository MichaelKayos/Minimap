/**
 * Meldet einem Fenster den Stand der Release-Dateien: beobachtet mit dem Wächter nur `<Basisordner>/releases/plan/`,
 * Tiefe 0, nur `*.md` (`follow`, architecture/91). Der Basisordner wird bei jedem Lesen neu gefragt; wechselt er, zieht
 * der Wächter mit um.
 */
import { join } from 'node:path'
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { releases as contract } from '../../shared/contract/releases'
import type { ReleaseFolder } from '../../shared/releases/change'
import { follow, type Follower } from '../../shared/util/follow'
import { publish } from '../page/publish'
import type { Connection } from '../ports/connection'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatch, FileWatcher } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'
import { planFolder, readReleases } from './folder'

/** So lange sammelt der Wächter Meldungen, bevor er liest. */
const COLLECT_MS = 100

export interface ReleaseWatchParts {
  files: Pick<EnvironmentFiles, 'list' | 'readText' | 'resolve'>
  watcher: FileWatcher
  log: Pick<Logger, 'error'>
  /** Der Basisordner des Boards, wie er gerade eingestellt ist (`WorkflowConfig.root`). */
  rootOf(environment: AbsolutePath): Promise<string>
}

/** Eine Beobachtung eines Fensters; ein neues `watch` legt eine neue an. */
class ReleaseWatch implements Disposable {
  private readonly parts: ReleaseWatchParts
  private readonly environment: AbsolutePath
  private readonly follower: Follower
  /** Der beobachtete Ordner; `null` vor dem ersten Lesen. */
  private folder: EntryPath | undefined | null = null
  private watching: FileWatch | undefined
  private closed = false

  constructor(parts: ReleaseWatchParts, environment: AbsolutePath, send: (state: ReleaseFolder) => void) {
    this.parts = parts
    this.environment = environment
    this.follower = follow<ReleaseFolder>({
      read: () => this.read(),
      same: (previous, next) => JSON.stringify(previous) === JSON.stringify(next),
      publish: send,
      collectMs: COLLECT_MS,
      failed: (error) => parts.log.error('Release-Dateien ließen sich nicht lesen', error)
    })
    void this.follower.refresh()
  }

  /** Das Board zeigt diesen Basisordner; ist es ein anderer als der beobachtete, liest das Fenster neu. */
  rootShown(environment: AbsolutePath, root: string): void {
    if (environment === this.environment && planFolder(root) !== this.folder) this.follower.touch()
  }

  /** Die App hat in dieser Umgebung geschrieben: sofort lesen, statt auf den Wächter zu warten. */
  written(environment: AbsolutePath): void {
    if (environment === this.environment) void this.follower.now()
  }

  private async read(): Promise<ReleaseFolder> {
    const folder = planFolder(await this.parts.rootOf(this.environment))
    if (folder !== this.folder) await this.watch(folder)
    return readReleases(this.parts.files, this.environment, folder)
  }

  private async watch(folder: EntryPath | undefined): Promise<void> {
    const root = folder === undefined ? undefined : await this.watchable(folder)
    if (this.closed) return
    this.watching?.close()
    this.folder = folder
    this.watching =
      root === undefined
        ? undefined
        : this.parts.watcher.watch(
            root,
            { depth: 0, keep: [{ depth: 0, suffix: '.md' }] },
            (event) => {
              if (event.kind === 'error') this.parts.log.error(`Beobachten von ${root}`, event.message)
              // Auch bei `ready`: Was zwischen Lesen und Anschluss geschah, meldet der Wächter nicht einzeln.
              else this.follower.touch()
            },
            { environment: this.environment, owner: 'releases' }
          )
  }

  /** Wo der Wächter ansetzt, auch bevor es den Ordner gibt; nichts, wenn er aus der Umgebung hinausführt. */
  private async watchable(folder: EntryPath): Promise<string | undefined> {
    const found = await this.parts.files.resolve(this.environment, folder)
    if (found.kind === 'entry') return found.target
    if (found.kind === 'absent') return found.path
    return found.kind === 'unreachable' ? join(this.environment, ...folder.split('/')) : undefined
  }

  dispose(): void {
    this.closed = true
    this.follower.close()
    this.watching?.close()
  }
}

/** Das Teil eines Fensters: höchstens eine Beobachtung. Der Zähler läuft über alle weiter, damit kein alter Stand gilt. */
export class ReleasesOfWindow implements Disposable {
  private readonly parts: ReleaseWatchParts
  private current: ReleaseWatch | undefined
  private revision = 0

  constructor(parts: ReleaseWatchParts) {
    this.parts = parts
  }

  watch(environment: AbsolutePath, connection: Connection): void {
    this.dispose()
    this.current = new ReleaseWatch(this.parts, environment, (state) =>
      publish(connection, contract.state, { revision: ++this.revision, ...state })
    )
  }

  rootShown(environment: AbsolutePath, root: string): void {
    this.current?.rootShown(environment, root)
  }

  written(environment: AbsolutePath): void {
    this.current?.written(environment)
  }

  dispose(): void {
    this.current?.dispose()
    this.current = undefined
  }
}
