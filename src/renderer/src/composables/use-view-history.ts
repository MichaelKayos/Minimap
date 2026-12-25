/**
 * Verbindet die Umgebung mit dem Verlauf ihrer Ansichten (app-rahmen/30):
 * merkt sich, was der Hauptbereich zeigt (`stores/view.ts`), und setzt bei
 * Zurück und Vor die gemerkte Ansicht wieder (user-interface/02). Zurück und Vor
 * selbst tragen die Titelzeile, die Kürzel und die Maustasten des Fensters.
 */
import { onBeforeUnmount, onMounted } from 'vue'
import { api } from '../app/api'
import { directionOfButton, keyBelongsToTerminal } from '../frame/history-keys'
import { terminalOf } from '../frame/content-queries'
import { refresh, resolveWith, type Resolve } from '../frame/layout-memory'
import { useDragStore } from '../stores/drag'
import { useSessionsStore } from '../stores/sessions'
import { useShellsStore } from '../stores/shells'
import { isReadOnly, useTerminalsStore } from '../stores/terminals'
import { useViewStore, type NavigateHow, type ViewChange } from '../stores/view'
import { useViewTabsStore } from '../stores/view-tabs'
import { useViewPanesStore } from '../stores/view-panes'
import { useViewHistoryStore } from '../stores/view-history'
import { restorableIn, tabStep } from '../frame/tab-history'
import { contentsOf, viewKey, type ViewHistoryEntry, type View } from '../frame/view-history'
import { useDomEvent } from './use-dom-event'
import { useKeys, type KeyContext } from './use-keys'
import { usePageExists } from './use-page-exists'

export function useViewHistory(): void {
  const terminals = useTerminalsStore()
  const drag = useDragStore()
  const sessions = useSessionsStore()
  const shells = useShellsStore()
  const shown = useViewStore()
  const shownTabs = useViewTabsStore()
  const shownPanes = useViewPanesStore()
  const history = useViewHistoryStore()
  const pages = usePageExists()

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

  /** Ein Eintrag zählt nur, wenn es ihn noch gibt und er in den vorderen Tab zurückkommen kann (app-rahmen/96). */
  const resolves = (view: View): boolean => restorableIn(shownTabs.tabs, view) && exists(view)

  function exists(view: View): boolean {
    if (view.kind !== 'open') return pages.exists(view)
    // Das Board unter dem Vollbild ist eine Seite wie jede andere (`pages.ts`).
    if (view.via && !pages.exists(view.via)) return false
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
    if (view.kind !== 'open') return view
    const workspace = view.kind === 'open' && (view.restoreShares || view.layout.durable)
    const layout = refresh(view.layout, resolveToday(await missingFiles(view), workspace))
    if (layout) return { ...view, layout }
    return view.via ?? { kind: 'grid' }
  }

  /** Läuft eine Session schon in einem anderen Fenster, geht es dorthin, und hier bleibt alles. */
  async function shownElsewhere(view: View, stillWanted: () => boolean): Promise<boolean> {
    for (const content of contentsOf(view)) {
      const id = terminalOf(content)
      if (id && !terminals.isHere(id) && (await terminals.showElsewhere(id, stillWanted)) !== 'unavailable') return true
    }
    return false
  }

  /**
   * Zurück und Vor (app-rahmen/44): baut die Anordnung aus dem Eintrag auf. Was
   * dabei sein Feld verlässt, verlässt es wirklich; eine Datei mit Änderungen
   * darunter fragt vorher, und „Abbrechen“ lässt alles, wie es war (`false`).
   * Führt der Schritt aus der Anordnung heraus, bleibt sie behalten wie bei
   * Zurück zum Raster und fragt nichts. Ein Schritt ohne den Nutzer (`quiet`) geht in kein anderes Fenster und
   * verdrängt keinen Fensterwunsch, der noch läuft.
   */
  async function show({ reading, ...view }: ViewHistoryEntry, { quiet }: NavigateHow = {}): Promise<boolean> {
    drag.closePicker()
    if (reading && viewKey(view) === viewKey(shown.view)) return true
    // Beim letzten Schritt gibt der nun deaktivierte Knopf die Tastatur ab.
    const stillWanted = quiet
      ? () => true
      : terminals.newFocusIntent(true, (focused) =>
          focused.matches('button.history-back:disabled, button.history-forward:disabled')
        )
    const origin = shown.view
    const tabs = shownTabs.tabs
    const zoom = shownPanes.maximized
    const valid = (): boolean =>
      stillWanted() && shown.view === origin && shownTabs.tabs === tabs && shownPanes.maximized === zoom
    const target = await restored(view)
    // Fällt das einzige Leseziel weg, bleibt die aktuelle Ansicht. Andere Felder dürfen weiter aufgehen.
    if (reading && target.kind !== 'open') return false
    if (!valid() || (!quiet && (await shownElsewhere(target, valid)))) return false
    if (!valid()) return false
    return shown.navigate({ type: 'restore', view: target }, { valid, ...(quiet && { quiet }) })
  }

  // Jeder Wechsel kommt in den Verlauf seines Tabs, sobald er steht: Ein Weg über mehrere
  // Schritte (erst zurück zum Raster, dann das Board) ist ein Aufruf von
  // `navigate` und darum ein Eintrag. Ein Wechsel des Tabs ist keiner (app-rahmen/96).
  const settle = (change?: ViewChange): void => {
    const after = change ? change.tabs.after : shownTabs.tabs
    history.keep(after.list.map(({ id }) => id))
    const step = tabStep(change?.tabs.before, after, change?.workspace === true)
    if (step) history.follow(step)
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
