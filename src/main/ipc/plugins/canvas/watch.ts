/**
 * Hält die offene Canvas und ihre Dateiknoten aktuell. Wie bei der Vorschau
 * sieht die App regelmäßig nach, damit sie auch Ersetzen, Löschen und Verweise
 * bemerkt. Bewusst nicht über den Port `FileWatcher`, aus denselben Gründen wie
 * dort (performance/01); dazu lägen die Dateiknoten verstreut im Vault, je einer
 * bräuchte einen eigenen Wächter. Die Zeitgeber laufen nur, solange die Canvas
 * offen ist, und fragen je Durchgang höchstens `MAX_CANVAS_FILES` Stände ab;
 * solange sich nichts ändert, seltener (`poll`, architecture/91).
 */
import { childEntry, type AbsolutePath, type EntryPath } from '../../../../shared/brands'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { Connection } from '../../../ports/connection'
import type { CanvasState, CanvasUpdate } from '../../../../shared/canvas/model'
import { canvas as contract, MAX_CANVAS_FILES, type CanvasFilePreview } from '../../../../shared/contract/canvas'
import type { ImageOwner, ImageResources } from '../../../page/image-resources'
import type { PaneId } from '../../../../shared/pane'
import { publish } from '../../../page/publish'
import type { Disposable } from '../../../ports/disposable'
import { WindowPart, type ScopeOf } from '../../../page/connection-scope'
import type { Logger } from '../../../ports/logger'
import { readCanvas, vaultRootOf } from './file'
import { previewImages, previewStateOf, readPreview, type PreviewRead } from '../../../explorer'
import { poll } from '../../../../shared/util/follow'

/** So oft sieht die App nach, solange sich etwas ändert. */
export const CHECK_MS = 500

/**
 * Meldet den Inhalt der Canvas und danach jede Änderung. Gibt eine Funktion zum
 * Beenden zurück.
 */
export function watchCanvas(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  entry: EntryPath,
  show: (state: CanvasState) => void,
  log: Pick<Logger, 'error'>,
  checkMs = CHECK_MS
): () => void {
  const poller = poll<string>({
    // Vor dem Lesen: Was sich währenddessen ändert, fällt beim nächsten Mal auf.
    look: () => previewStateOf(files, environmentPath, entry),
    async apply(_state, live) {
      const read = await readCanvas(files, environmentPath, entry)
      if (live()) show(read)
      return true
    },
    ms: checkMs,
    failed: (error) => log.error(`Canvas ${entry}`, error)
  })
  return () => poller.close()
}

interface FilesWatcher {
  /** Ersetzt die Dateien, höchstens `MAX_CANVAS_FILES`. Pfade wie im Knoten. */
  set(files: readonly string[]): void
  close(): void
}

/** Wie der Wächter der Dateiknoten an die Dateien kommt. Tests ersetzen das. */
export interface CanvasFiles {
  /** Die Vault-Wurzel der Canvas, leer ohne Vault. */
  vaultRoot(environmentPath: AbsolutePath, canvasEntry: EntryPath): Promise<EntryPath>
  /** Ändert sich, sobald sich ändert, was die Vorschau zeigt. */
  state(environmentPath: AbsolutePath, entry: EntryPath): Promise<string>
  preview(environmentPath: AbsolutePath, entry: EntryPath): Promise<PreviewRead>
}

/** Die Dateiknoten über den Datei-Port. */
export const canvasFilesOf = (files: EnvironmentFiles): CanvasFiles => ({
  vaultRoot: (environmentPath, canvasEntry) => vaultRootOf(files, environmentPath, canvasEntry),
  state: (environmentPath, entry) => previewStateOf(files, environmentPath, entry),
  preview: (environmentPath, entry) => readPreview(files, environmentPath, entry, 'canvas')
})

/** Wie die Vorschau einen Pfad außerhalb der Umgebung zeigt: Es gibt ihn hier nicht. */
const NOT_HERE: PreviewRead = { kind: 'unavailable', reason: 'missing' }

/** Pfade im Knoten gelten ab dem Vault; mit `..` ist es keiner darin. */
function inVault(vault: EntryPath, file: string): EntryPath | undefined {
  return childEntry(vault, ...file.split(/[\\/]/).filter((part) => part && part !== '.'))
}

/**
 * Sieht mit einem Zeitgeber nach den Dateiknoten einer Canvas. Meldet beim
 * ersten Mal alle, danach nur, was sich geändert hat, je Datei ein Ereignis.
 */
export function watchCanvasFiles(
  environmentPath: AbsolutePath,
  canvasEntry: EntryPath,
  show: (files: Record<string, CanvasFilePreview>) => void,
  access: CanvasFiles,
  owner: ImageOwner,
  log: Pick<Logger, 'error'>,
  checkMs = CHECK_MS
): FilesWatcher {
  const shown = previewImages(owner, environmentPath)
  let files: string[] = []
  /** Je Datei der Stand, den das Fenster zuletzt bekam. */
  const known = new Map<string, string>()

  /** Je gewünschter Datei: wie im Knoten, im Vault, und ihr Stand. */
  async function look(): Promise<[string, EntryPath | undefined, string][]> {
    const vault = await access.vaultRoot(environmentPath, canvasEntry)
    const seen: [string, EntryPath | undefined, string][] = []
    for (const file of files) {
      const entry = inVault(vault, file)
      // Ein Pfad mit `..`: Er bleibt nicht im Vault; die Vorschau zeigt ihn wie eine fehlende Datei.
      seen.push([
        file,
        entry,
        entry === undefined ? 'missing' : `${entry}|${await access.state(environmentPath, entry)}`
      ])
    }
    return seen
  }

  const poller = poll({
    look,
    // Gleich, wenn das Fenster jede Datei schon in diesem Stand hat.
    same: (_previous, next) => next.every(([file, , state]) => known.get(file) === state),
    async apply(seen, live) {
      for (const [file, entry, state] of seen) {
        if (known.get(file) === state) continue
        const preview = entry === undefined ? NOT_HERE : await access.preview(environmentPath, entry)
        // Inzwischen ersetzt: Das nächste Mal.
        if (!live() || !files.includes(file)) continue
        known.set(file, state)
        show({ [file]: { path: entry ?? file, preview: shown.show(file, entry, preview) } })
      }
      return true
    },
    ms: checkMs,
    failed: (error) => log.error(`Dateien der Canvas ${canvasEntry}`, error)
  })

  return {
    set(next) {
      files = [...new Set(next)].slice(0, MAX_CANVAS_FILES)
      for (const file of known.keys()) {
        if (files.includes(file)) continue
        known.delete(file)
        shown.forget(file)
      }
      // Nicht warten, bis der nächste Prüfabstand um ist.
      poller.now()
    },
    close() {
      poller.close()
      shown.dispose()
    }
  }
}

interface ShownCanvas {
  path: string
  closeCanvas: () => void
  files?: FilesWatcher
}

/**
 * Je Fenster und Feld (Slot) läuft höchstens eine Canvas samt Dateien. Sie
 * endet, wenn die Oberfläche das Feld ohne Canvas meldet, spätestens mit dem Fenster.
 */
class CanvasesOfWindow implements Disposable {
  readonly slots = new Map<PaneId, ShownCanvas>()

  stop(slot: PaneId): void {
    const shown = this.slots.get(slot)
    shown?.closeCanvas()
    shown?.files?.close()
    this.slots.delete(slot)
  }

  dispose(): void {
    for (const slot of [...this.slots.keys()]) this.stop(slot)
  }
}

/** Die Canvas je Fenster: Der Zusammenbau baut das einmal, so teilen zwei Zusammenbauten keinen Teil (architecture/99). */
/** Was die Canvas braucht: woher sie liest, wie sie das Fenster der Seite findet und wohin Fehler gehen. */
interface CanvasWatchParts {
  observeActivity?: import('../../../../shared/registration').ObserveActivity | undefined
  images: ImageResources
  files: EnvironmentFiles
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
}

export function createCanvasWatch({ files, images, scopeOf, log, observeActivity }: CanvasWatchParts) {
  const canvases = new WindowPart<CanvasesOfWindow>()

  /**
   * Ab jetzt zeigt dieses Feld des Fensters die Canvas, ohne `entry` keine: Dann
   * enden Canvas und Dateiknoten des Feldes, etwa weil es schließt. Ihr Inhalt
   * kommt sofort, danach bei jeder Änderung.
   */
  function showCanvas(
    environmentPath: AbsolutePath,
    slot: PaneId,
    entry: EntryPath | undefined,
    contents: Connection
  ): void {
    const part = canvases.of(scopeOf(contents), () => new CanvasesOfWindow())
    part.stop(slot)
    if (entry === undefined || !canvases.alive) return
    const activity = observeActivity?.(environmentPath, { name: 'document', kind: 'polling', interval: CHECK_MS })
    const close = watchCanvas(
      files,
      environmentPath,
      entry,
      (state) => {
        activity?.notify()
        const update: CanvasUpdate = { slot, path: entry, state }
        publish(contents, contract.update, update)
      },
      log
    )
    part.slots.set(slot, {
      path: entry,
      closeCanvas() {
        activity?.dispose()
        close()
      }
    })
  }

  /**
   * Ab jetzt hält dieses Feld die Dateiknoten aktuell, und zwar nur die der
   * gezeigten Canvas `canvasPath`. Ihr Stand kommt sofort, danach bei jeder Änderung.
   */
  function watchFilesOf(
    environmentPath: AbsolutePath,
    slot: PaneId,
    canvasPath: EntryPath,
    paths: readonly string[],
    contents: Connection
  ): void {
    const shown = canvases.of(scopeOf(contents), () => new CanvasesOfWindow()).slots.get(slot)
    if (shown?.path !== canvasPath || !canvases.alive) return
    shown.files ??= watchCanvasFiles(
      environmentPath,
      canvasPath,
      (previews) => publish(contents, contract.files, { slot, files: previews }),
      canvasFilesOf(files),
      images.forPage(contents),
      log
    )
    shown.files.set(paths)
  }

  /** Abgeschaltet (erweiterungen/07, Q11): Die Wächter aller Fenster enden, neue entstehen keine. */
  return { showCanvas, watchFilesOf, dispose: () => canvases.dispose() }
}

export type CanvasWatch = ReturnType<typeof createCanvasWatch>
