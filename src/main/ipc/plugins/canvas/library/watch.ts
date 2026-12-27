/**
 * Hält das Board aktuell, das der Whiteboard-Editor eines Fensters zeigt
 * (whiteboard-canvas/01). Gleicher Wächter wie die Canvas im Explorer
 * (`watchCanvas`), nur gegen die Wurzel des Bereichs: im Projekt die Umgebung,
 * persönlich der Ordner im Profil. Je Fenster höchstens ein Board; es endet,
 * wenn die Oberfläche keines mehr meldet, spätestens mit dem Fenster.
 *
 * Dazu die Dateiknoten im Ausschnitt (whiteboard-canvas/04), wie in `watchCanvasFiles`. Sie liegen
 * immer in der Umgebung des Fensters, nie im Profil: im Projekt ab dem Vault des Boards, bei einem
 * persönlichen Board ab der Wurzel der Umgebung.
 */
import { ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../../../../shared/brands'
import { whiteboardLibrary as contract, type WhiteboardScope } from '../../../../../shared/contract/whiteboard-library'
import type { ObserveActivity } from '../../../../../shared/registration'
import { isCanvasName } from '../../../../../shared/whiteboard/file-name'
import { canvasFilesOf, CHECK_MS, watchCanvas, watchCanvasFiles, type CanvasFiles } from '../watch'
import type { ImageResources } from '../../../../page/image-resources'
import { publish } from '../../../../page/publish'
import { WindowPart, type ScopeOf } from '../../../../page/connection-scope'
import type { Disposable } from '../../../../ports/disposable'
import type { EnvironmentFiles } from '../../../../ports/environment-files'
import type { Logger } from '../../../../ports/logger'
import type { Connection } from '../../../../ports/connection'

class ShownBoard implements Disposable {
  close: (() => void) | undefined
  /** Bereich und Pfad des gezeigten Boards; nur seine Dateiknoten werden beobachtet. */
  board: { scope: WhiteboardScope; entry: EntryPath } | undefined
  files: ReturnType<typeof watchCanvasFiles> | undefined

  stop(): void {
    this.close?.()
    this.close = undefined
    this.board = undefined
    this.files?.close()
    this.files = undefined
  }

  dispose(): void {
    this.stop()
  }
}

interface WhiteboardWatchParts {
  observeActivity?: ObserveActivity | undefined
  files: EnvironmentFiles
  images: ImageResources
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
}

/** Woher die Dateiknoten kommen: persönliche Boards haben keinen Vault in der Umgebung. */
function sourcesOf(files: EnvironmentFiles, scope: WhiteboardScope): CanvasFiles {
  const access = canvasFilesOf(files)
  return scope === 'project' ? access : { ...access, vaultRoot: () => Promise.resolve(ROOT_ENTRY) }
}

export function createWhiteboardWatch({ files, images, scopeOf, log, observeActivity }: WhiteboardWatchParts) {
  const shown = new WindowPart<ShownBoard>()

  /** Ab jetzt zeigt der Editor dieses Fensters das Board `entry` unter `root`; ohne `entry` keines. */
  function show(root: AbsolutePath, scope: WhiteboardScope, entry: EntryPath | undefined, contents: Connection): void {
    const board = shown.of(scopeOf(contents), () => new ShownBoard())
    board.stop()
    if (entry === undefined || !isCanvasName(entry) || !shown.alive) return
    board.board = { scope, entry }
    // Nur ein Projektboard gehört zu einer Umgebung; der Ordner im Profil ist keine.
    const activity =
      scope === 'project'
        ? observeActivity?.(root, { name: 'whiteboard', kind: 'polling', interval: CHECK_MS })
        : undefined
    const close = watchCanvas(
      files,
      root,
      entry,
      (state) => {
        activity?.notify()
        publish(contents, contract.update, { scope, path: entry, state })
      },
      log
    )
    board.close = () => {
      activity?.dispose()
      close()
    }
  }

  /**
   * Ab jetzt hält der Editor dieses Fensters die Dateiknoten `paths` des Boards aktuell, nur wenn er
   * dieses Board zeigt. `environment` ist die Umgebung des Fensters; ihr Stand kommt sofort, danach je Änderung.
   */
  function watchFiles(
    environment: AbsolutePath,
    scope: WhiteboardScope,
    entry: EntryPath,
    paths: readonly string[],
    contents: Connection
  ): void {
    const board = shown.of(scopeOf(contents), () => new ShownBoard())
    if (board.board?.scope !== scope || board.board.entry !== entry || !shown.alive) return
    board.files ??= watchCanvasFiles(
      environment,
      entry,
      (previews) => publish(contents, contract.files, { scope, path: entry, files: previews }),
      sourcesOf(files, scope),
      images.forPage(contents),
      log
    )
    board.files.set(paths)
  }

  /** Abgeschaltet (erweiterungen/07, Q11): Die Wächter aller Fenster enden, neue entstehen keine. */
  return { show, watchFiles, dispose: () => shown.dispose() }
}

export type WhiteboardWatch = ReturnType<typeof createWhiteboardWatch>
