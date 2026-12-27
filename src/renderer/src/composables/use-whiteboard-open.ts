/**
 * „Whiteboard öffnen“ (app-whiteboards/06): die Liste, dieselben Projektdateien wie in der Bibliothek, und der Weg zur gewählten Datei. Das Whiteboard einer Seite öffnet
 * sich auf ihr, ein leeres und eines ohne erreichbare Seite auf der leeren Fläche.
 */
import { shallowRef } from 'vue'
import type { ListedWhiteboard, WhiteboardList } from '../../../shared/whiteboard/saved'
import { api } from '../app/api'
import { useEnvironmentStore } from '../stores/environment'
import { useWhiteboardStore } from '../stores/whiteboard'
import { adopted, isUnsaved } from '../whiteboard/page-file'
import type { WhiteboardFilesAccess } from './use-whiteboard-files'
import type { WhiteboardPageAccess } from './use-whiteboard-page'
import { useWhiteboardRefresh } from './use-whiteboard-refresh'

type Opened = Exclude<Awaited<ReturnType<typeof api.whiteboards.open>>, { reason: unknown }>

export function useWhiteboardOpen(
  page: WhiteboardPageAccess,
  { confirmShown, confirmLeave }: Pick<WhiteboardFilesAccess, 'confirmShown' | 'confirmLeave'>
) {
  const store = useWhiteboardStore()
  const environments = useEnvironmentStore()
  const refresh = useWhiteboardRefresh()
  const listed = shallowRef<WhiteboardList>()

  const shown = () => store.drawingAt(page.key.value)

  async function openList(): Promise<void> {
    const drawing = shown()
    const stillHere = environments.staysHere()
    const found = await api.whiteboards.listProject().catch(() => ({ reason: 'failed' as const }))
    if (!stillHere()) return
    drawing.loadProblem = 'reason' in found ? found.reason : undefined
    if (!('reason' in found)) listed.value = found
  }

  const closeList = (): void => void (listed.value = undefined)

  /**
   * Erst fragen, dann lesen: „Speichern“ schreibt vielleicht genau diese Datei. Wer während des Lesens weiterzeichnet,
   * wird noch einmal gefragt.
   */
  async function read(path: string): Promise<Opened | undefined> {
    for (;;) {
      if (!(await confirmLeave())) return undefined
      const drawing = shown()
      const { board } = drawing
      const opened = await api.whiteboards.open({ path }).catch(() => ({ reason: 'failed' as const }))
      if ('reason' in opened) {
        drawing.loadProblem = opened.reason
        return undefined
      }
      if (!store.blank || drawing.board === board) return opened
    }
  }

  /** Zeigt die Datei auf ihrer Seite. Ungespeichertes aus einer anderen Datei der Seite geht nur nach der Frage. */
  async function showOnPage(opened: Opened): Promise<void> {
    const { file, board } = opened
    const drawing = shown()
    // Schon seine Datei: Vielleicht lief daneben ein Speichern, dann ist das Gelesene überholt.
    if (drawing.saved?.file.path === file.path) return void (await refresh(drawing, page.hold()))
    if (drawing.saved && isUnsaved(drawing) && !(await confirmShown())) return
    Object.assign(drawing, drawing.saved ? { board, saved: opened } : adopted(drawing, opened))
  }

  async function openFile({ path }: ListedWhiteboard): Promise<void> {
    closeList()
    const stillHere = environments.staysHere()
    const opened = await read(path)
    if (!opened || !stillHere()) return
    const { page: home, ...file } = opened.file
    const saved = { ...opened, file }
    if (home?.view && (await page.reach(home.view))) {
      if (!stillHere()) return
      store.showOverApp()
      return showOnPage(saved)
    }
    if (!stillHere()) return
    Object.assign(store.openBlank(), { board: opened.board, saved })
  }

  return { listed, openList, closeList, openFile }
}
