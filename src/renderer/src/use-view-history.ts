/**
 * Verbindet die Umgebung mit dem Verlauf ihrer Ansichten (app-rahmen/30):
 * merkt sich, was der Hauptbereich zeigt, und stellt einen Eintrag wieder her.
 * Zurück und Vor selbst tragen die Titelzeile, die Kürzel und die Maustasten
 * des Fensters.
 */
import { computed, onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
import { api } from './app/api'
import { directionOfButton, directionOfKey, keyBelongsToTerminal } from './history-keys'
import * as split from './split-view'
import { useSessionsStore } from './stores/sessions'
import { useTerminalsStore } from './stores/terminals'
import { useViewHistoryStore } from './stores/view-history'
import { useWorkflowStore } from './stores/workflow'
import { contentsOf, viewKey, viewOf, type View } from './view-history'
import { isFullscreen } from './workspace-view'

type ListKind = 'archive' | 'ended'
type OpenView = Extract<View, { kind: 'open' }>

export function useViewHistory(shown: {
  list: Ref<ListKind | undefined>
  showSessionList(kind: ListKind): Promise<void>
}): void {
  const terminals = useTerminalsStore()
  const workflow = useWorkflowStore()
  const sessions = useSessionsStore()
  const history = useViewHistoryStore()

  const current = computed(() =>
    viewOf({
      list: shown.list.value,
      workflowView: workflow.view,
      feature: workflow.featureId,
      epic: workflow.epicId,
      activeId: terminals.activeId,
      readingId: terminals.readingId,
      previewPath: terminals.previewPath,
      newSessionShown: terminals.newSessionShown,
      split: terminals.splitView
    }))

  /** Die Session gibt es noch (oder die Liste ist noch nicht da). */
  const sessionExists = (id: string): boolean => !sessions.sessions || sessions.sessions.some((one) => one.id === id)
  const featureExists = (id: string): boolean => workflow.features.some((one) => one.id === id)

  /** Das Epic gibt es noch: eingetragen oder von einem Feature genannt (solange Konfiguration und Stand fehlen, gilt es). */
  const epicExists = (id: string): boolean =>
    !workflow.config || !workflow.snapshot || workflow.config.epics.some((one) => one.id === id) || workflow.features.some((one) => one.epic === id)

  function resolves(view: View): boolean {
    if (view.kind === 'features') return !view.epic || epicExists(view.epic)
    if (view.kind === 'board') return featureExists(view.feature) && (!view.epic || epicExists(view.epic))
    if (view.kind !== 'open') return true
    if (view.via?.kind === 'board' && !featureExists(view.via.feature)) return false
    if ((view.via?.kind === 'board' || view.via?.kind === 'features') && view.via.epic && !epicExists(view.via.epic)) return false
    return contentsOf(view).every((content) => content.kind === 'file' || sessionExists(content.id))
  }

  /** Das Board unter dem Vollbild, wie es war; ohne eines gibt es keines. */
  function showVia(via: OpenView['via']): void {
    shown.list.value = undefined
    if (via?.kind === 'board') showBoard(via.feature, via.epic)
    else if (via?.kind === 'features') showFeatures(via.epic)
    else workflow.close()
  }

  /** Das Feature Backlog, mit seinem Epic, wenn es offen war. */
  function showFeatures(epic: string | undefined): void {
    if (epic) workflow.showEpic(epic)
    else workflow.showFeatures()
  }

  /** Das Board, mit dem Epic als Rückweg: Es muss vor dem Board gesetzt sein (`showBoard` behält es nur für dessen Features). */
  function showBoard(feature: string, epic: string | undefined): void {
    workflow.epicId = epic
    workflow.showBoard(feature)
  }

  async function showOpen(view: OpenView): Promise<void> {
    showVia(view.via)
    const { primary, second } = view
    if (primary.kind === 'file') await terminals.showFile(primary.path)
    else if (!primary.reading) await terminals.open(primary.id)
    else {
      const session = sessions.sessions?.find(({ id }) => id === primary.id)
      if (session) await terminals.openSession(session)
    }
    if (!second) return
    if (second.content.kind === 'file') terminals.splitView = split.drop(terminals.splitView, second.side, second.content)
    else terminals.openSessionAtEdge(second.side, second.content.id)
    terminals.splitView = split.activate(terminals.splitView, second.active)
  }

  async function show(view: View): Promise<void> {
    terminals.closePicker()
    // Erst aus dem Vollbild: Eine Datei mit Änderungen fragt, und bei „Abbrechen“ bleibt alles.
    await terminals.back()
    if (isFullscreen(terminals)) return
    switch (view.kind) {
      case 'open':
        return showOpen(view)
      case 'grid':
        shown.list.value = undefined
        return workflow.close()
      case 'archive':
      case 'ended':
        return shown.showSessionList(view.kind)
      case 'features':
        shown.list.value = undefined
        return showFeatures(view.epic)
      case 'board':
        shown.list.value = undefined
        return showBoard(view.feature, view.epic)
    }
  }

  // Jede neue Ansicht kommt in den Verlauf, nach einer Atempause: Mancher
  // Wechsel läuft über Zwischenschritte (erst das Raster, dann das Board), die
  // keine eigene Ansicht sind.
  let timer: ReturnType<typeof setTimeout> | undefined
  const settle = (): void => {
    const view = current.value
    if (view) history.record(view)
  }
  watch(
    () => (current.value ? viewKey(current.value) : undefined),
    () => {
      clearTimeout(timer)
      timer = setTimeout(settle, 0)
    }
  )

  // Die Kürzel gelten im ganzen Fenster, außer ein Dialog liegt darüber oder das Terminal hat den Fokus.
  const onKeydown = (event: KeyboardEvent): void => {
    const direction = directionOfKey(event, api.host)
    if (!direction || event.defaultPrevented || keyBelongsToTerminal(event.target, api.host)) return
    if (document.querySelector('dialog:modal')) return
    event.preventDefault()
    void history[direction]()
  }
  // Die Maustasten „Zurück“ und „Vor“; ohne `preventDefault` ginge Chromium selbst „zurück“.
  const onMouseup = (event: MouseEvent): void => {
    const direction = directionOfButton(event.button)
    if (!direction) return
    event.preventDefault()
    void history[direction]()
  }

  let detach: (() => void) | undefined
  onMounted(() => {
    detach = history.attach({ resolves, show, current: () => current.value })
    settle()
    window.addEventListener('keydown', onKeydown)
    window.addEventListener('mouseup', onMouseup)
  })
  onBeforeUnmount(() => {
    clearTimeout(timer)
    detach?.()
    window.removeEventListener('keydown', onKeydown)
    window.removeEventListener('mouseup', onMouseup)
  })
}
