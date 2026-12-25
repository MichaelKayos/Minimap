import { watch } from 'vue'
import type { Release } from '../canvas/document-registry'
import { canLeave, flushWithRetries } from '../canvas/leave'
import type { LeaveDecision } from '../explorer/edit-guard'
import { useEditingStore } from '../stores/editing'
import type { createCanvasDocument } from './use-canvas-document'
import { m } from './use-i18n'
import type { TextEdit } from './use-text-edit'

interface CanvasLeave {
  path: string
  usable: () => boolean
  canvas: ReturnType<typeof createCanvasDocument>
  edit: TextEdit
  /** Gibt das gemeinsame Dokument frei (`stores/canvas-documents.ts`); abgebaut wird es erst mit der letzten Ansicht. */
  release: (how: Release) => void
}

/** Sichert Entwürfe beim Schließen und trennt beim Workspace-Wechsel Rückfrage und Wirkung. */
export function useCanvasLeave({ path, usable, canvas, edit, release }: CanvasLeave) {
  const editing = useEditingStore()
  let discard = false
  /** „Verwerfen“ auf die Rückfrage: Das letzte Schreiben beim Schließen bleibt, gehalten wird danach nichts. */
  let dropped = false

  // Weiterarbeiten widerruft „Verwerfen“; bis dahin gilt es für alle, die auf demselben Weg noch fragen.
  watch([canvas.doc, edit.editing], () => (dropped = false), { flush: 'sync' })

  const hasUnsaved = (): boolean => !dropped && usable() && (canvas.dirty.value || edit.hasUnsaved())

  async function writeAll(): Promise<boolean> {
    edit.end()
    return flushWithRetries(
      () => canvas.flush(),
      (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    )
  }

  async function askDiscard(): Promise<boolean> {
    const text = m().files.editing
    dropped =
      (await editing.ask({
        message: m().canvas.edit.discard,
        choices: [
          { id: 'discard', label: text.discard },
          { id: 'cancel', label: text.cancel }
        ],
        defaultId: 'cancel',
        cancelId: 'cancel'
      })) === 'discard'
    return dropped
  }

  async function confirmLeave(): Promise<boolean> {
    if (dropped || !usable()) return true
    const written = await writeAll()
    return canLeave(written, edit.hasUnsaved(), askDiscard)
  }

  async function prepareLeave(): Promise<LeaveDecision | undefined> {
    const choice = await editing.askUnsaved(path.slice(path.lastIndexOf('/') + 1))
    switch (choice) {
      case 'cancel':
        return undefined
      case 'save':
        return { save: async () => (await writeAll()) && !edit.hasUnsaved() }
      case 'discard':
        return {
          finish() {
            discard = true
          }
        }
    }
  }

  /** Vor dem Entladen kann das Fenster nicht auf den Schreibvorgang warten. */
  function onUnload(): void {
    edit.end()
    void canvas.flush()
  }

  /**
   * Verworfen oder geschrieben gibt die Ansicht das Dokument frei. Nur geänderte Stände, die nicht in die Datei
   * kamen und nicht verworfen sind, bleiben für die nächste Ansicht stehen; eine nie gelesene Canvas nie.
   */
  function close(): void {
    // Verworfen, oder nie ein brauchbarer Stand: nichts zu schreiben.
    if (discard || !usable()) {
      release({ unsaved: true, discard: true })
      return
    }
    const done = (written: boolean) => release({ unsaved: !written && canvas.dirty.value, discard: dropped })
    void writeAll().then(done, () => done(false))
  }

  return { hasUnsaved, confirmLeave, prepareLeave, onUnload, close }
}
