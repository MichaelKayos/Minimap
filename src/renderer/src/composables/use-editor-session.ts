/**
 * Der Editor einer Datei der Vorschau als Ganzes: der Stand (`edit-model`), das
 * automatische Speichern (`auto-saver`) und was beide verbindet. Die Ansicht
 * ruft nur noch auf, was der Nutzer tut. Ohne Oberfläche, aber reaktiv über das Modell aus `use-edit-model.ts`.
 */
import type { FilePreview, FileSaveResult } from '../../../shared/explorer'
import { createEditModel } from './use-edit-model'
import { createAutoSaver } from '../preview/auto-saver'
import type { EditGuard } from '../explorer/edit-guard'

interface SaveRequest {
  path: string
  text: string
  expectedHash: string | null
  overwrite: boolean
}

/** Scheitert der Aufruf selbst, ist es ein gescheitertes Speichern mit Grund. */
export function failedSave(error: unknown): FileSaveResult {
  return { ok: false, reason: 'failed', message: error instanceof Error ? error.message : String(error) }
}

interface EditorSessionOptions {
  path: string
  /** Der Name der Datei für die Rückfrage. */
  name: string
  save(request: SaveRequest): Promise<FileSaveResult>
  confirmOverwrite(): Promise<boolean>
  show(preview: FilePreview): void
  /** Der Schalter „Automatisch speichern“. */
  autoSave(): boolean
}

export function createEditorSession(options: EditorSessionOptions) {
  const model = createEditModel({
    path: options.path,
    save: (path, text, expectedHash, overwrite) =>
      options.save({ path, text, expectedHash, overwrite }).catch(failedSave),
    confirmOverwrite: options.confirmOverwrite,
    show: options.show
  })

  const autoSaver = createAutoSaver({
    enabled: options.autoSave,
    // Steht eine Entscheidung zur Änderung von außen aus, wartet das Speichern.
    ready: () => model.dirty.value && !model.notice.value,
    save: () => model.save({ silent: true })
  })

  /** Cmd+S, und beim Verlassen. Gespeichert wird sofort. */
  function saveNow(): Promise<boolean> {
    autoSaver.cancel()
    return model.save()
  }

  const guard: EditGuard = {
    path: options.path,
    name: options.name,
    isDirty: () => model.dirty.value,
    canAutoSave: () => !model.notice.value,
    save: saveNow,
    autoSave: () => {
      autoSaver.cancel()
      return model.save({ silent: true })
    },
    snapshot: () => (model.base.value ? { draft: model.draft.value, base: model.base.value } : undefined)
  }

  return {
    model,
    guard,
    saveNow,
    /** Der Nutzer tippt: Der Text im Editor ist neu, die Frist beginnt. */
    input(text: string): void {
      model.draft.value = text
      autoSaver.touch()
    },
    /** „Neu laden“. */
    reloadFromDisk(): void {
      autoSaver.cancel()
      model.reload()
    },
    /** „Meine Fassung behalten“: Die Wahl ist getroffen, das automatische Speichern darf wieder. */
    keepMine(): void {
      model.keep()
      if (model.dirty.value) autoSaver.touch()
    },
    /** Wird der Schalter eingeschaltet, speichert es auch bestehende Änderungen. */
    autoSaveChanged(on: boolean): void {
      if (on && model.dirty.value) autoSaver.touch()
      else autoSaver.cancel()
    },
    /** Beim Schließen der Ansicht. */
    dispose(): void {
      autoSaver.cancel()
    }
  }
}
