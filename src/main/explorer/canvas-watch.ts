/**
 * Hält die offene Canvas und ihre Dateiknoten aktuell. Wie bei der Vorschau
 * sieht die App regelmäßig nach, damit sie auch Ersetzen, Löschen und Verweise
 * bemerkt. Bewusst nicht über den Port `FileWatcher`, aus denselben Gründen wie
 * dort (technik/121); dazu lägen die Dateiknoten verstreut im Vault, je einer
 * bräuchte einen eigenen Wächter. Die Zeitgeber laufen nur, solange die Canvas
 * offen ist, und fragen je Durchgang höchstens `MAX_CANVAS_FILES` Stände ab.
 */
import type { Page } from '../ports/page'
import type { CanvasState, CanvasUpdate } from '../../shared/canvas/model'
import { canvas as contract, MAX_CANVAS_FILES, type CanvasFilePreview } from '../../shared/contract/canvas'
import type { FilePreview } from '../../shared/explorer'
import type { PaneId } from '../../shared/pane'
import { publish } from '../ipc/publish'
import { scopeOf, WindowPart, type Disposable } from '../ipc/window-scope'
import { logError } from '../logger'
import { readCanvas, vaultRootOf } from './canvas-file'
import { readPreview } from './preview'
import { stateOf } from './preview-watch'

/** So oft sieht die App nach. */
const CHECK_MS = 500

/**
 * Meldet den Inhalt der Canvas und danach jede Änderung. Gibt eine Funktion zum
 * Beenden zurück.
 */
export function watchCanvas(
  environmentPath: string,
  entry: string,
  show: (state: CanvasState) => void,
  checkMs = CHECK_MS
): () => void {
  let closed = false
  let timer: NodeJS.Timeout | undefined
  let shown: string | undefined

  async function check(): Promise<void> {
    try {
      // Vor dem Lesen: Was sich währenddessen ändert, fällt beim nächsten Mal auf.
      const state = await stateOf(environmentPath, entry)
      if (!closed && state !== shown) {
        const read = await readCanvas(environmentPath, entry)
        if (closed) return
        shown = state
        show(read)
      }
    } catch (error) {
      logError(`Canvas ${entry}`, error)
    }
    // Erst danach: So überholt kein Lesen das nächste.
    if (!closed) timer = setTimeout(() => void check(), checkMs)
  }
  void check()

  return () => {
    closed = true
    clearTimeout(timer)
  }
}

interface FilesWatcher {
  /** Ersetzt die Dateien, höchstens `MAX_CANVAS_FILES`. Pfade wie im Knoten. */
  set(files: readonly string[]): void
  close(): void
}

/** Wie der Wächter der Dateiknoten an die Dateien kommt. Tests ersetzen das. */
export interface CanvasFiles {
  /** Die Vault-Wurzel der Canvas, leer ohne Vault. */
  vaultRoot(environmentPath: string, canvasEntry: string): Promise<string>
  /** Ändert sich, sobald sich ändert, was die Vorschau zeigt. */
  state(environmentPath: string, entry: string): Promise<string>
  preview(environmentPath: string, entry: string): Promise<FilePreview>
}

export const nodeCanvasFiles: CanvasFiles = {
  vaultRoot: vaultRootOf,
  state: stateOf,
  preview: readPreview
}

/** Pfade im Knoten gelten ab dem Vault. */
function inVault(vault: string, file: string): string {
  const clean = file.replace(/^[\\/]+/, '')
  return vault ? `${vault}/${clean}` : clean
}

/**
 * Sieht mit einem Zeitgeber nach den Dateiknoten einer Canvas. Meldet beim
 * ersten Mal alle, danach nur, was sich geändert hat, je Datei ein Ereignis.
 */
export function watchCanvasFiles(
  environmentPath: string,
  canvasEntry: string,
  show: (files: Record<string, CanvasFilePreview>) => void,
  access: CanvasFiles = nodeCanvasFiles,
  checkMs = CHECK_MS
): FilesWatcher {
  let closed = false
  let running = false
  let timer: NodeJS.Timeout | undefined
  let files: string[] = []
  const known = new Map<string, string>()

  async function check(): Promise<void> {
    running = true
    try {
      const wanted = files
      const vault = await access.vaultRoot(environmentPath, canvasEntry)
      const changed: [string, string, string][] = []
      for (const file of wanted) {
        const entry = inVault(vault, file)
        const state = `${entry}|${await access.state(environmentPath, entry)}`
        if (known.get(file) !== state) changed.push([file, entry, state])
      }
      for (const [file, entry, state] of changed) {
        const preview = await access.preview(environmentPath, entry)
        // Inzwischen ersetzt: Das nächste Mal.
        if (closed || !files.includes(file)) continue
        known.set(file, state)
        // Ein Ereignis je Datei: höchstens eine Vorschau (bis `PREVIEW_IMAGE_BYTES`)
        // im Speicher und in einer Nachricht, nicht bis zu 50 auf einmal.
        show({ [file]: { path: entry, preview } })
      }
    } catch (error) {
      logError(`Dateien der Canvas ${canvasEntry}`, error)
    }
    running = false
    if (!closed) timer = setTimeout(() => void check(), checkMs)
  }
  void check()

  return {
    set(next) {
      files = [...new Set(next)].slice(0, MAX_CANVAS_FILES)
      for (const file of known.keys()) if (!files.includes(file)) known.delete(file)
      // Nicht warten, bis der nächste Prüfabstand um ist.
      if (!closed && !running) {
        clearTimeout(timer)
        void check()
      }
    },
    close() {
      closed = true
      clearTimeout(timer)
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

const canvases = new WindowPart<CanvasesOfWindow>()

/**
 * Ab jetzt zeigt dieses Feld des Fensters die Canvas, ohne `entry` keine: Dann
 * enden Canvas und Dateiknoten des Feldes, etwa weil es schließt. Ihr Inhalt
 * kommt sofort, danach bei jeder Änderung.
 */
export function showCanvas(
  environmentPath: string,
  slot: PaneId,
  entry: string | undefined,
  contents: Page
): void {
  const part = canvases.of(scopeOf(contents), () => new CanvasesOfWindow())
  part.stop(slot)
  if (entry === undefined) return
  part.slots.set(slot, {
    path: entry,
    closeCanvas: watchCanvas(environmentPath, entry, (state) => {
      const update: CanvasUpdate = { slot, path: entry, state }
      publish(contents, contract.update, update)
    })
  })
}

/**
 * Ab jetzt hält dieses Feld die Dateiknoten aktuell, und zwar nur die der
 * gezeigten Canvas `canvasPath`. Ihr Stand kommt sofort, danach bei jeder Änderung.
 */
export function watchFilesOf(
  environmentPath: string,
  slot: PaneId,
  canvasPath: string,
  files: readonly string[],
  contents: Page
): void {
  const shown = canvases.of(scopeOf(contents), () => new CanvasesOfWindow()).slots.get(slot)
  if (shown?.path !== canvasPath) return
  shown.files ??= watchCanvasFiles(environmentPath, canvasPath, (previews) =>
    publish(contents, contract.files, { slot, files: previews })
  )
  shown.files.set(files)
}
