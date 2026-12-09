/**
 * Verbindet die Umgebung mit dem Verlauf ihrer Ansichten (app-rahmen/30):
 * merkt sich, was der Hauptbereich zeigt (`stores/view.ts`), und setzt bei
 * Zurück und Vor die gemerkte Ansicht wieder (technik/136). Zurück und Vor
 * selbst tragen die Titelzeile, die Kürzel und die Maustasten des Fensters.
 */
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { api } from '../app/api'
import { directionOfButton, directionOfKey, keyBelongsToTerminal } from '../shell/history-keys'
import { terminalOf } from '../shell/main-view'
import { layoutKey, panes, replace, type Content } from '../shell/layout'
import { useDragStore } from '../stores/drag'
import { useSessionsStore } from '../stores/sessions'
import { isReadOnly, useTerminalsStore } from '../stores/terminals'
import { useViewStore } from '../stores/view'
import { useViewHistoryStore } from '../stores/view-history'
import { useWorkflowStore } from '../stores/workflow'
import { contentsOf, historyView, viewKey, type View } from '../shell/view-history'
import { useWindowKey } from './use-window-key'
import { isFullscreen } from '../shell/workspace-view'

export function useViewHistory(): void {
  const terminals = useTerminalsStore()
  const drag = useDragStore()
  const workflow = useWorkflowStore()
  const sessions = useSessionsStore()
  const shown = useViewStore()
  const history = useViewHistoryStore()

  const current = computed(() => historyView(shown.view))

  const sessionOf = (id: string) => sessions.sessions?.find((one) => one.id === id)
  /** Die Session gibt es noch (oder die Liste ist noch nicht da). */
  const sessionExists = (id: string): boolean => !sessions.sessions || !!sessionOf(id)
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

  /** Eine Session geht heute so auf, wie ein Klick sie öffnet: als Terminal nur, wenn sie hier laufen kann. */
  function today(content: Content): Content {
    if (content.kind !== 'session') return content
    const session = sessionOf(content.id)
    return session ? { ...content, reading: isReadOnly(session) } : content
  }

  /** Die Ansicht mit dem heutigen Stand ihrer Sessions. */
  function restored(view: View): View {
    if (view.kind !== 'open') return view
    const layout = panes(view.layout).reduce(
      (now, pane) => (pane.content ? replace(now, pane.id, today(pane.content)) : now),
      view.layout
    )
    return { ...view, layout }
  }

  /** Läuft eine Session schon in einem anderen Fenster, geht es dorthin, und hier bleibt alles. */
  async function shownElsewhere(view: View): Promise<boolean> {
    for (const content of contentsOf(view)) {
      const id = terminalOf(content)
      if (id && !terminals.openIds.includes(id) && (await api.terminal.showElsewhere(id))) return true
    }
    return false
  }

  async function show(view: View): Promise<void> {
    drag.closePicker()
    // Erst aus dem Vollbild; die Anordnung bleibt dabei erhalten (app-rahmen/43).
    await terminals.back()
    if (isFullscreen(shown)) return
    const target = restored(view)
    // Ist es die behaltene Anordnung, kommt sie zurück, wie sie ist (dieselben Felder, samt ungespeicherten Änderungen).
    if (target.kind === 'open' && shown.parked && layoutKey(target.layout) === layoutKey(shown.parked)) return shown.set({ ...target, layout: shown.parked })
    if (await shownElsewhere(target)) return
    // Eine andere Anordnung löst die behaltene ab: Ungespeichertes darin fragt vorher (bis app-rahmen/44).
    if (target.kind === 'open' && !(await terminals.dropArrangement())) return
    shown.set(target)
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

  // Die Kürzel gelten im ganzen Fenster, außer ein Overlay liegt darüber (`useWindowKey`) oder das Terminal hat den Fokus.
  useWindowKey((event) => {
    const direction = directionOfKey(event, api.host)
    if (!direction || event.defaultPrevented || keyBelongsToTerminal(event.target, api.host)) return
    event.preventDefault()
    void history[direction]()
  })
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
    window.addEventListener('mouseup', onMouseup)
  })
  onBeforeUnmount(() => {
    clearTimeout(timer)
    detach?.()
    window.removeEventListener('mouseup', onMouseup)
  })
}
