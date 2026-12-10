/**
 * Verbindet die Umgebung mit dem Verlauf ihrer Ansichten (app-rahmen/30):
 * merkt sich, was der Hauptbereich zeigt (`stores/view.ts`), und setzt bei
 * Zurück und Vor die gemerkte Ansicht wieder (technik/136). Zurück und Vor
 * selbst tragen die Titelzeile, die Kürzel und die Maustasten des Fensters.
 */
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { api } from '../app/api'
import { directionOfButton, directionOfKey, keyBelongsToTerminal } from '../shell/history-keys'
import { layoutOf, terminalOf } from '../shell/main-view'
import { leavingPanes, paneById, type Content } from '../shell/layout'
import { refresh, resolveWith, type Resolve } from '../shell/layout-memory'
import { useDragStore } from '../stores/drag'
import { useLeaveGuardsStore } from '../stores/leave-guards'
import { useSessionsStore } from '../stores/sessions'
import { isReadOnly, useTerminalsStore } from '../stores/terminals'
import { useViewStore } from '../stores/view'
import { useViewHistoryStore } from '../stores/view-history'
import { useWorkflowStore } from '../stores/workflow'
import { useWorktreesStore } from '../stores/worktrees'
import { contentsOf, historyView, viewKey, type View } from '../shell/view-history'
import { useWindowKey } from './use-window-key'

export function useViewHistory(): void {
  const terminals = useTerminalsStore()
  const guards = useLeaveGuardsStore()
  const drag = useDragStore()
  const workflow = useWorkflowStore()
  const sessions = useSessionsStore()
  const shown = useViewStore()
  const history = useViewHistoryStore()
  const worktrees = useWorktreesStore()

  const current = computed(() => historyView(shown.view))

  const featureExists = (id: string): boolean => workflow.features.some((one) => one.id === id)

  /** Das Epic gibt es noch: eingetragen oder von einem Feature genannt (solange Konfiguration und Stand fehlen, gilt es). */
  const epicExists = (id: string): boolean =>
    !workflow.config ||
    !workflow.snapshot ||
    workflow.config.epics.some((one) => one.id === id) ||
    workflow.features.some((one) => one.epic === id)

  /**
   * Wie ein Inhalt heute aufgeht, wie beim Laden der gemerkten Anordnung
   * (app-rahmen/43): unter der neuen ID seiner Session, als Leseansicht, wenn
   * sie hier nicht laufen kann; Archiviertes und Dateien aus `missing` fallen
   * weg. Solange die Liste der Sessions fehlt, bleiben alle.
   */
  function resolveToday(missing?: ReadonlySet<string>): Resolve {
    return resolveWith(sessions.sessions ?? [], isReadOnly, {
      keepUnknown: !sessions.sessions,
      ...(missing ? { missing } : {})
    })
  }

  /** Einen aufgeräumten Worktree gibt es nicht mehr; der Hauptordner bleibt. */
  const worktreeExists = (shown: string | null): boolean =>
    shown === null || worktrees.worktrees.some(({ path }) => path === shown)

  /** Ohne Epic oder mit einem, das es noch gibt. */
  const epicShown = (epic: string | undefined): boolean => !epic || epicExists(epic)

  /** Gibt es Board oder Übersicht noch, aus denen eine offene Anordnung kam? */
  function viaExists(via: Extract<View, { kind: 'open' }>['via']): boolean {
    if (via?.kind === 'board') return featureExists(via.feature) && epicShown(via.epic)
    return via?.kind !== 'features' || epicShown(via.epic)
  }

  function resolves(view: View): boolean {
    if (view.kind === 'worktree') return worktreeExists(view.path)
    if (view.kind === 'features') return epicShown(view.epic)
    if (view.kind === 'board') return featureExists(view.feature) && epicShown(view.epic)
    // Eine Anordnung, von der noch etwas bleibt; was es nicht mehr gibt, fällt beim Wiederherstellen weg.
    if (view.kind === 'open') return viaExists(view.via) && !!refresh(view.layout, resolveToday())
    return true
  }

  /** Die Dateien der Ansicht, die es nicht mehr gibt. Scheitert die Nachfrage, gelten alle als da. */
  async function missingFiles(view: View): Promise<Set<string>> {
    const paths = contentsOf(view).flatMap((content) => (content.kind === 'file' ? [content.path] : []))
    if (!paths.length) return new Set()
    return new Set(await api.app.missingFiles(paths).catch(() => []))
  }

  /**
   * Die Ansicht, wie es sie heute gibt (app-rahmen/44): Inhalte, die es nicht
   * mehr gibt, fallen weg, und ihre Nachbarn bekommen den Platz. Bleibt nichts,
   * gibt es keine Anordnung, nur das Board darunter oder das Raster.
   */
  async function restored(view: View): Promise<View> {
    if (view.kind !== 'open') return view
    const layout = refresh(view.layout, resolveToday(await missingFiles(view)))
    if (layout) return { ...view, layout }
    return view.via ?? { kind: 'grid' }
  }

  /** Läuft eine Session schon in einem anderen Fenster, geht es dorthin, und hier bleibt alles. */
  async function shownElsewhere(view: View): Promise<boolean> {
    for (const content of contentsOf(view)) {
      const id = terminalOf(content)
      if (id && !terminals.openIds.includes(id) && (await api.terminal.showElsewhere(id))) return true
    }
    return false
  }

  /**
   * Zurück und Vor (app-rahmen/44): baut die Anordnung aus dem Eintrag auf. Was
   * dabei sein Feld verlässt, verlässt es wirklich; eine Datei mit Änderungen
   * darunter fragt vorher, und „Abbrechen“ lässt alles, wie es war (`false`).
   * Führt der Schritt aus der Anordnung heraus, bleibt sie behalten wie bei
   * Zurück zum Raster und fragt nichts.
   */
  async function show(view: View): Promise<boolean> {
    drag.closePicker()
    const target = await restored(view)
    if (await shownElsewhere(target)) return false
    const before = shown.arrangement
    const after = layoutOf(target)
    const leaving = after ? leavingPanes(before, after) : []
    if (leaving.length && !(await guards.confirm(leaving))) return false
    const left: (Content | undefined)[] = before ? leaving.map((id) => paneById(before, id)?.content) : []
    // Die neue Session beim Start geht, wie beim Zurück aus ihrem Vollbild.
    if (shown.newSessionShown) await terminals.back()
    shown.set(target)
    terminals.releaseLeft(left)
    return true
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
