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
}

/** Sichert Entwürfe beim Schließen und trennt beim Workspace-Wechsel Rückfrage und Wirkung. */
export function useCanvasLeave({ path, usable, canvas, edit }: CanvasLeave) {
  const editing = useEditingStore()
  let discard = false

  const hasUnsaved = (): boolean => usable() && (canvas.dirty.value || edit.hasUnsaved())

  async function writeAll(): Promise<boolean> {
    edit.end()
    return flushWithRetries(
      () => canvas.flush(),
      (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    )
  }

  async function askDiscard(): Promise<boolean> {
    const text = m().files.editing
    const { canvas } = m()
    return (
      (await editing.ask({
        message: canvas.edit.discard,
        choices: [
          { id: 'discard', label: text.discard },
          { id: 'cancel', label: text.cancel }
        ],
        defaultId: 'cancel',
        cancelId: 'cancel'
      })) === 'discard'
    )
  }

  async function confirmLeave(): Promise<boolean> {
    if (!usable()) return true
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

  function close(): void {
    if (discard) canvas.dispose()
    else void writeAll().finally(() => canvas.dispose())
  }

  return { hasUnsaved, confirmLeave, prepareLeave, onUnload, close }
}
