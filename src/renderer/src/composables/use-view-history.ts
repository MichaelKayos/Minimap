/**
 * Verbindet die Umgebung mit dem Verlauf ihrer Ansichten (app-rahmen/30):
 * merkt sich, was der Hauptbereich zeigt (`stores/view.ts`), und setzt bei
 * Zurück und Vor die gemerkte Ansicht wieder (user-interface/02). Zurück und Vor
 * selbst tragen die Titelzeile, die Kürzel und die Maustasten des Fensters.
 */
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { api } from '../app/api'
import { directionOfButton, keyBelongsToTerminal } from '../frame/history-keys'
import { terminalOf } from '../frame/main-view'
import { pageResolves, type PageFacts } from '../frame/pages'
import { refresh, resolveWith, type Resolve } from '../frame/layout-memory'
import { useCostsStore } from '../stores/costs'
import { useDragStore } from '../stores/drag'
import { useSessionsStore } from '../stores/sessions'
import { useShellsStore } from '../stores/shells'
import { isReadOnly, useTerminalsStore } from '../stores/terminals'
import { useViewStore, type ViewChange } from '../stores/view'
import { useViewHistoryStore } from '../stores/view-history'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useWorktreesStore } from '../stores/worktrees'
import { contentsOf, historyView, viewKey, type ViewHistoryEntry, type View } from '../frame/view-history'
import { useDomEvent } from './use-dom-event'
import { useKeys, type KeyContext } from './use-keys'

export function useViewHistory(): void {
  const terminals = useTerminalsStore()
  const drag = useDragStore()
  const board = useWorkflowStateStore()
  const sessions = useSessionsStore()
  const shells = useShellsStore()
  const shown = useViewStore()
  const history = useViewHistoryStore()
  const worktrees = useWorktreesStore()
  const costs = useCostsStore()

  const current = computed(() => historyView(shown.view))

  const featureExists = (id: string): boolean => board.features.some((one) => one.id === id)

  /** Das Epic gibt es noch: eingetragen oder von einem Feature genannt (solange Konfiguration und Stand fehlen, gilt es). */
  const epicExists = (id: string): boolean =>
    !board.config ||
    !board.snapshot ||
    board.config.epics.some((one) => one.id === id) ||
    board.features.some((one) => one.epic === id)

  /**
   * Wie ein Inhalt heute aufgeht, wie beim Laden der gemerkten Anordnung
   * (app-rahmen/43): unter der neuen ID seiner Session, als Leseansicht, wenn
   * sie hier nicht laufen kann; Archiviertes und Dateien aus `missing` fallen
   * weg, ebenso Shells, die es nicht mehr gibt (terminal/42). Solange die Liste
   * der Sessions fehlt, bleiben alle Sessions.
   */
  function resolveToday(missing?: ReadonlySet<string>, workspace = false): Resolve {
    return resolveWith(
      sessions.sessions ?? [],
      (session) => isReadOnly(session) || (workspace && !terminals.openIds.includes(session.id)),
      {
        keepUnknown: !sessions.sessions,
        shells: shells.ids,
        ...(missing ? { missing } : {})
      }
    )
  }

  /** Ein Ticket gibt es noch; solange der Stand fehlt, gilt es (wie beim Review). */
  const ticketExists = (path: string): boolean =>
    !board.snapshot || board.tickets.some((ticket) => ticket.path === path)

  /** Eine Session hat noch Verbrauch im zuletzt gelesenen Stoff der Kosten; ohne ihn gilt sie (kosten/07). */
  const sessionExists = (id: string): boolean =>
    !costs.data || costs.data.sessions.some(({ sessionId }) => sessionId === id)

  const facts: PageFacts = { featureExists, epicExists, ticketExists, sessionExists }

  /** Einen aufgeräumten Worktree gibt es nicht mehr; der Hauptordner bleibt (worktree-management/09). */
  const worktreeExists = (shown: string | null): boolean =>
    shown === null || worktrees.worktrees.some(({ path }) => path === shown)

  function resolves(view: View): boolean {
    if (view.kind === 'review') return ticketExists(view.path)
    if (view.kind === 'worktree') return worktreeExists(view.path)
    if (view.kind !== 'open' && view.kind !== 'detail') return pageResolves(view, facts)
    // Das Board unter dem Vollbild ist eine Seite wie jede andere (`pages.ts`).
    if (view.via && !pageResolves(view.via, facts)) return false
    // Eine Anordnung, von der noch etwas bleibt; was es nicht mehr gibt, fällt beim Wiederherstellen weg.
    return !!refresh(view.layout, resolveToday())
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
    if (view.kind !== 'open' && view.kind !== 'detail') return view
    const workspace = view.kind === 'open' && (view.restoreShares || view.layout.durable)
    const layout = refresh(view.layout, resolveToday(await missingFiles(view), workspace))
    if (layout) return { ...view, layout }
    return view.via ?? { kind: 'grid' }
  }

  /** Läuft eine Session schon in einem anderen Fenster, geht es dorthin, und hier bleibt alles. */
  async function shownElsewhere(view: View, stillWanted: () => boolean): Promise<boolean> {
    for (const content of contentsOf(view)) {
      const id = terminalOf(content)
      if (id && !terminals.openIds.includes(id) && (await terminals.showElsewhere(id, stillWanted)) !== 'unavailable')
        return true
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
  async function show({ reading, ...view }: ViewHistoryEntry): Promise<boolean> {
    drag.closePicker()
    if (reading && viewKey(view) === viewKey(shown.view)) return true
    // Beim letzten Schritt gibt der nun deaktivierte Knopf die Tastatur ab.
    const stillWanted = terminals.newFocusIntent(true, (focused) =>
      focused.matches('button.history-back:disabled, button.history-forward:disabled')
    )
    const origin = shown.view
    const parked = shown.parked
    const zoom = shown.maximized
    const valid = (): boolean =>
      stillWanted() && shown.view === origin && shown.parked === parked && shown.maximized === zoom
    const target = await restored(view)
    // Fällt das einzige Leseziel weg, bleibt die aktuelle Ansicht. Andere Felder dürfen weiter aufgehen.
    if (reading && target.kind !== 'open' && target.kind !== 'detail') return false
    if (!valid() || (await shownElsewhere(target, valid))) return false
    if (!valid()) return false
    return shown.navigate({ type: 'restore', view: target }, { valid })
  }

  // Jeder Wechsel kommt in den Verlauf, sobald er steht: Ein Weg über mehrere
  // Schritte (erst zurück zum Raster, dann das Board) ist ein Aufruf von
  // `navigate` und darum ein Eintrag.
  const settle = (change?: ViewChange): void => {
    const workspace = change?.workspaceHistory
    if (change && workspace) {
      history.recordWorkspace(workspace.mode, workspace.before, change.after)
      return
    }
    const view = current.value
    if (view) history.record(view)
  }

  // Die Kürzel gelten im ganzen Fenster, außer ein Overlay liegt darüber (`useWindowKey`) oder das Terminal hat den Fokus.
  const go =
    (direction: 'back' | 'forward') =>
    ({ target }: KeyContext): boolean => {
      if (keyBelongsToTerminal(target, api.host)) return false
      void history[direction]()
      return true
    }
  useKeys({ 'history-back': go('back'), 'history-forward': go('forward') })
  // Die Maustasten „Zurück“ und „Vor“; ohne `preventDefault` ginge Chromium selbst „zurück“.
  const onMouseup = (event: MouseEvent): void => {
    const direction = directionOfButton(event.button)
    if (!direction) return
    event.preventDefault()
    void history[direction]()
  }

  let detach: (() => void) | undefined
  let stopRecording: (() => void) | undefined
  onMounted(() => {
    detach = history.attach({ resolves, show, current: () => shown.view })
    stopRecording = shown.onNavigated(settle)
    settle()
  })
  useDomEvent('window', 'mouseup', onMouseup)
  onBeforeUnmount(() => {
    stopRecording?.()
    detach?.()
  })
}
