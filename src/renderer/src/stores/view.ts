import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { paneIdOf, paneNumber, type PaneId } from '../../../shared/pane'
import { paneById, panes, setShare, type Content } from '../layout'
import { basePane, besidePane, fileOf, keepShares, layoutOf, next, readingOf, terminalOf, viaOf, type Side, type ViewEvent } from '../main-view'
import * as drawn from '../split-view'
import type { View } from '../view-history'

/**
 * Was der Hauptbereich zeigt (technik/136): die eine `View` dieses Fensters.
 * Alles andere liest sie hier ab; ändern geht über `dispatch` (`main-view.ts`)
 * oder, bei Zurück und Vor, über `set`. Eine offene Ansicht ist eine Anordnung
 * von Feldern (`layout.ts`); die IDs neuer Felder zählt dieser Store hoch.
 */
export const useViewStore = defineStore('view', () => {
  const view = shallowRef<View>({ kind: 'grid' })
  /** Über dieser Randzone schwebt gerade etwas, das man zieht. Noch ist nichts geteilt. */
  const hovering = ref<Side>()
  /**
   * Der Teiler wird gerade gezogen. Solange passen die Terminals ihre Größe nur
   * gedrosselt an, damit die PTY nicht bei jedem Pixel eine neue bekommt.
   */
  const dividerMoving = ref(false)
  /** Wie viele Feld-IDs dieses Fenster schon vergeben hat: Keine kommt zweimal. */
  let paneCount = 0

  function apply(after: View): void {
    if (layoutOf(after)?.root.kind === 'split') hovering.value = undefined
    view.value = after
  }

  /** Die Ansicht wechselt, etwa bei Zurück und Vor. Eine schon offene Teilung behält ihre Anteile. */
  function set(after: View): void {
    // Kommt eine Anordnung von außen, vergibt das Fenster danach nur höhere IDs.
    const restored = layoutOf(after)
    if (restored) paneCount = Math.max(paneCount, ...panes(restored).map(({ id }) => paneNumber(id)))
    apply(keepShares(view.value, after))
  }

  function dispatch(event: ViewEvent): void {
    const after = next(view.value, event, paneIdOf(paneCount + 1))
    if (after === view.value) return
    paneCount += 1
    apply(after)
  }

  /** Die Anordnung der offenen Ansicht. */
  const layout = computed(() => layoutOf(view.value))
  /** Das Feld, das schon im Vollbild war: Der Hauptbereich zeigt es an seinem Platz. */
  const base = computed(() => basePane(view.value))
  /** Das Feld daneben, falls geteilt ist. */
  const beside = computed(() => besidePane(view.value))
  /** Das Feld mit der Tastatur. */
  const activePane = computed<PaneId | undefined>(() => layout.value?.active)
  const isSplit = computed(() => !!beside.value)
  /** Die Session im Vollbild, als Terminal. */
  const activeId = computed(() => terminalOf(base.value?.content))
  /** Die Session in der Leseansicht des älteren Feldes. */
  const readingId = computed(() => readingOf(base.value?.content))
  /** Die Datei in der Vorschau des älteren Feldes, relativ zur Umgebung. */
  const previewPath = computed(() => fileOf(base.value?.content))
  /** Das Vollbild zeigt die neue Session, die noch keine ID hat. */
  const newSessionShown = computed(() => view.value.kind === 'starting')
  /** Statt des Rasters die archivierten oder die beendeten Sessions. */
  const list = computed(() => (view.value.kind === 'archive' || view.value.kind === 'ended' ? view.value.kind : undefined))
  /** Features oder Board, auch unter einem Vollbild. */
  const workflowView = computed(() => viaOf(view.value)?.kind)
  /** Das geöffnete Epic (workflow-board/49): in der Übersicht seine Seite, im Board der Rückweg dorthin. */
  const epic = computed(() => viaOf(view.value)?.epic)
  /** Was `split-view.ts` zeichnet: die Anordnung und die Randzone, über der etwas schwebt. */
  const drawing = computed<drawn.Drawing>(() => ({ layout: layout.value, hovering: hovering.value }))
  /** Die Datei im Feld daneben. */
  const besidePath = computed(() => fileOf(beside.value?.content))
  /** Die Session im Feld daneben, als Terminal oder als Leseansicht. */
  const besideSession = computed(() => (beside.value?.content?.kind === 'session' ? beside.value.content : undefined))
  /** Das Terminal im Feld daneben. */
  const besideTerminalId = computed(() => terminalOf(beside.value?.content))
  /** Wie breit die linke und die rechte Hälfte sind, in Prozent. */
  const shares = computed(() => drawn.shares(drawing.value))
  /** Das ältere Feld bekommt die Tastatur, auch ohne Teilung. */
  const baseHasKeys = computed(() => !beside.value || activePane.value === base.value?.id)

  /** Was das Feld zeigt. */
  function contentOf(pane: PaneId | undefined): Content | undefined {
    return pane === undefined || !layout.value ? undefined : paneById(layout.value, pane)?.content
  }

  /** Ob das Terminal der Session die Tastatur bekommt: ungeteilt immer, sonst im aktiven Feld. */
  function hasKeys(sessionId: string): boolean {
    if (!beside.value) return true
    return activePane.value === (besideTerminalId.value === sessionId ? beside.value.id : base.value?.id)
  }

  /** Ein Klick in ein Feld macht es aktiv. Ohne Feld geschieht nichts. */
  function activate(pane: PaneId | undefined): void {
    if (pane !== undefined) dispatch({ type: 'activate', pane })
  }

  /** Der Teiler steht jetzt bei `left` Prozent der Breite, von links gemessen. */
  function moveDivider(left: number): void {
    const now = view.value
    if (now.kind !== 'open') return
    const after = setShare(now.layout, [], 0, left)
    if (after !== now.layout) view.value = { ...now, layout: after }
  }

  function setDividerMoving(moving: boolean): void {
    dividerMoving.value = moving
  }

  /** Etwas schwebt über einer Randzone, oder mit `undefined` nicht mehr. Geteilt gibt es keine. */
  function hover(side: Side | undefined): void {
    if (!layout.value || panes(layout.value).length < 2) hovering.value = side
  }

  return {
    view,
    set,
    dispatch,
    layout,
    base,
    beside,
    activePane,
    isSplit,
    activeId,
    readingId,
    previewPath,
    newSessionShown,
    list,
    workflowView,
    epic,
    drawing,
    hovering,
    besidePath,
    besideSession,
    besideTerminalId,
    shares,
    baseHasKeys,
    contentOf,
    hasKeys,
    activate,
    dividerMoving,
    moveDivider,
    setDividerMoving,
    hover
  }
})
