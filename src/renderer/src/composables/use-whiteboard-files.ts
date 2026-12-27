/**
 * Whiteboards speichern und verlassen (app-whiteboards/05, 06). Eine Zeichnung bleibt offen, bis ihr Schreiben gelang;
 * wurde die Datei außen geändert, kommen beide Stände zusammen, und nur bei einem Konflikt entscheidet der Nutzer. Nur die leere Fläche fragt vor dem Schließen.
 */
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import type { WhiteboardFile, WhiteboardPage, WhiteboardReason } from '../../../shared/whiteboard/saved'
import { useEditingStore } from '../stores/editing'
import { useEnvironmentStore } from '../stores/environment'
import { BLANK_PAGE, useWhiteboardStore, type Drawing } from '../stores/whiteboard'
import { useWhiteboardSavesStore } from '../stores/whiteboard-saves'
import { isUnsaved } from '../whiteboard/page-file'
import type { HeldPage, WhiteboardPageAccess } from './use-whiteboard-page'
import { useWhiteboardRefresh } from './use-whiteboard-refresh'

/** Was die Leiste über die Datei der Zeichnung zeigt. */
export interface WhiteboardStorage {
  name?: string | undefined
  /** So viele Karten der Datei zeigt nur der Editor. */
  cards?: number | undefined
  /** Ohne Zeichnung und Datei gibt es nichts zu sagen. */
  state?: 'saved' | 'unsaved' | undefined
  problem?: WhiteboardReason | undefined
}

/** `commitNote`: übernimmt den Text einer Notiz, an der gerade geschrieben wird. */
export function useWhiteboardFiles(page: WhiteboardPageAccess, commitNote: () => void) {
  const store = useWhiteboardStore()
  const saves = useWhiteboardSavesStore()
  const editing = useEditingStore()
  const environments = useEnvironmentStore()
  const refresh = useWhiteboardRefresh()
  /** Der Dialog mit dem Namen ist offen; `done` erfährt, ob danach gespeichert ist. */
  const naming = shallowRef<{ drawing: Drawing; done: (saved: boolean) => void }>()
  const busy = shallowRef(false)

  /**
   * In dieselbe Datei. Wurde sie außen geändert, geht der zuletzt bekannte Stand als Grundlage mit; gefragt wird nur bei
   * einem Konflikt und bei einer gelöschten oder unlesbaren Datei.
   */
  async function overwrite(drawing: Drawing, file: WhiteboardFile, home?: WhiteboardPage): Promise<boolean> {
    const target = { kind: 'file' as const, path: file.path, ...(home && { page: home }) }
    const refused = await saves.write(drawing, { ...target, version: file.version })
    if (refused !== 'changed') return !refused
    const conflict = await saves.merge(drawing, { ...target, version: file.version })
    if (conflict !== 'changed') return !conflict
    if (!(await editing.askOverwrite(file.name))) return false
    return !(await saves.merge(drawing, { ...target, version: null }))
  }

  async function savePage(waiting: Drawing, held: HeldPage): Promise<boolean> {
    if (!(await refresh(waiting, held))) return false
    const drawing = store.today(waiting)
    if (!isUnsaved(drawing)) return true
    if (drawing.saved && !drawing.saved.missing) return overwrite(drawing, drawing.saved.file, held.home)
    return !(await saves.write(drawing, { kind: 'page', page: held.home }))
  }

  const askName = (drawing: Drawing): Promise<boolean> => new Promise((done) => (naming.value = { drawing, done }))

  function saveBlank(drawing: Drawing): Promise<boolean> {
    return drawing.saved ? overwrite(drawing, drawing.saved.file) : askName(drawing)
  }

  /** Speichert diese Zeichnung, auch wenn inzwischen eine andere Seite vorn steht; `held` fehlt bei der leeren Fläche. */
  const attempt =
    (waiting: Drawing, held: HeldPage | undefined): (() => Promise<boolean>) =>
    async () => {
      const drawing = store.today(waiting)
      drawing.problem = undefined
      if (!isUnsaved(drawing)) return true
      return held ? savePage(drawing, held) : saveBlank(drawing)
    }

  /** Die gezeigte Zeichnung und wie sie gespeichert wird. */
  function shown(): { drawing: Drawing; run: () => Promise<boolean> } {
    const drawing = store.drawingAt(page.key.value)
    return { drawing, run: attempt(drawing, store.blank ? undefined : page.hold()) }
  }

  function save(): Promise<boolean> {
    commitNote()
    const { drawing, run } = shown()
    return saves.save(drawing, run)
  }

  /** Fragt bei Ungespeichertem; `true`: Die gezeigte Zeichnung darf weg. */
  function confirmShown(): Promise<boolean> {
    commitNote()
    const { drawing, run } = shown()
    return saves.confirm(drawing, run)
  }

  /** Ob das Whiteboard schließen darf. */
  const confirmLeave = async (): Promise<boolean> => !store.blank || confirmShown()

  function finishNaming(saved: boolean): void {
    const { done } = naming.value ?? {}
    naming.value = undefined
    done?.(saved)
  }

  async function saveNamed(name: string): Promise<void> {
    const asked = naming.value
    if (!asked || busy.value) return
    busy.value = true
    const refused = await saves.write(asked.drawing, { kind: 'new', name }).finally(() => (busy.value = false))
    if (!refused && naming.value === asked) finishNaming(true)
  }

  function cancelNaming(): void {
    if (naming.value) naming.value.drawing.problem = undefined
    finishNaming(false)
  }

  onScopeDispose(saves.askBeforeLeaving(confirmLeave))
  watch(
    [page.key, () => environments.environment],
    ([at, environment]) => {
      if (environment && at !== BLANK_PAGE) void refresh(store.drawingAt(at), page.hold())
    },
    { immediate: true, flush: 'sync' }
  )
  onScopeDispose(() => finishNaming(false))

  /** `undefined`, wo es nichts zu speichern gibt: ohne geöffneten Ordner. */
  const storage = computed((): WhiteboardStorage | undefined => {
    if (!environments.environment) return undefined
    const drawing = store.drawingOf(page.key.value) ?? {}
    return {
      name: drawing.saved?.file.name ?? (store.blank ? undefined : page.title()),
      cards: drawing.saved?.cards,
      state: isUnsaved(drawing) ? 'unsaved' : drawing.saved && 'saved',
      problem: naming.value ? undefined : (drawing.problem ?? drawing.loadProblem)
    }
  })

  return {
    storage,
    /** Der offene Dialog mit dem Namen. */
    naming: computed(() => naming.value && { problem: naming.value.drawing.problem, busy: busy.value }),
    save,
    saveNamed,
    cancelNaming,
    confirmShown,
    confirmLeave
  }
}

export type WhiteboardFilesAccess = ReturnType<typeof useWhiteboardFiles>
