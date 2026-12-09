import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import {
  fileOf,
  next,
  primaryOf,
  readingOf,
  secondOf,
  splitOf,
  terminalOf,
  viaOf,
  type ViewEvent
} from '../shell/main-view'
import * as split from '../sessions/split-view'
import type { Half, Side } from '../sessions/split-view'
import type { View } from '../shell/view-history'

/**
 * Was der Hauptbereich zeigt (technik/136): die eine `View` dieses Fensters.
 * Alles andere liest sie hier ab; ändern geht über `dispatch` (`main-view.ts`)
 * oder, bei Zurück und Vor, über `set`.
 */
export const useViewStore = defineStore('view', () => {
  const view = shallowRef<View>({ kind: 'grid' })
  /** Wo der Teiler steht, in Prozent der Breite von links. Ohne Angabe in der Mitte. */
  const divider = ref<number>()
  /** Über dieser Randzone schwebt gerade etwas, das man zieht. Noch ist nichts geteilt. */
  const hovering = ref<Side>()
  /**
   * Der Teiler wird gerade gezogen. Solange passen die Terminals ihre Größe nur
   * gedrosselt an, damit die PTY nicht bei jedem Pixel eine neue bekommt.
   */
  const dividerMoving = ref(false)

  /** Die Ansicht wechselt. Eine neue Teilung beginnt mit dem Teiler in der Mitte. */
  function set(after: View): void {
    const second = secondOf(after)
    if (!second || !secondOf(view.value)) divider.value = undefined
    if (second) hovering.value = undefined
    view.value = after
  }

  function dispatch(event: ViewEvent): void {
    const after = next(view.value, event)
    if (after !== view.value) set(after)
  }

  const primary = computed(() => primaryOf(view.value))
  const second = computed(() => secondOf(view.value))
  /** Die Session im Vollbild, als Terminal. */
  const activeId = computed(() => terminalOf(primary.value))
  /** Die Session in der Leseansicht der ersten Hälfte. */
  const readingId = computed(() => readingOf(primary.value))
  /** Die Datei in der Vorschau der ersten Hälfte, relativ zur Umgebung. */
  const previewPath = computed(() => fileOf(primary.value))
  /** Das Vollbild zeigt die neue Session, die noch keine ID hat. */
  const newSessionShown = computed(() => view.value.kind === 'starting')
  /** Statt des Rasters die archivierten oder die beendeten Sessions. */
  const list = computed(() =>
    view.value.kind === 'archive' || view.value.kind === 'ended' ? view.value.kind : undefined
  )
  /** Features oder Board, auch unter einem Vollbild. */
  const workflowView = computed(() => viaOf(view.value)?.kind)
  /** Das geöffnete Epic (workflow-board/49): in der Übersicht seine Seite, im Board der Rückweg dorthin. */
  const epic = computed(() => viaOf(view.value)?.epic)
  const splitView = computed(() => splitOf(view.value, { divider: divider.value, hovering: hovering.value }))
  /** Die Datei in der zweiten Hälfte. */
  const secondPath = computed(() => fileOf(second.value?.content))
  /** Die Session in der zweiten Hälfte, als Terminal oder als Leseansicht. */
  const secondSession = computed(() => (second.value?.content.kind === 'session' ? second.value.content : undefined))
  /** Das Terminal der zweiten Hälfte. */
  const secondTerminalId = computed(() => terminalOf(second.value?.content))
  /** Wo die Hälften liegen und ob die freie erst das Ziel ist. */
  const layout = computed(() => split.placement(splitView.value))
  /** Wie breit die linke und die rechte Hälfte sind, in Prozent. */
  const shares = computed(() => split.shares(splitView.value))
  /** Die erste Hälfte bekommt die Tastatur. */
  const primaryHasKeys = computed(() => splitView.value.active === 'primary')

  /** Die Hälfte, die ein neu geöffneter Inhalt ersetzt. */
  const activeHalf = (): Half => second.value?.active ?? 'primary'

  /** Ob das Terminal der Session die Tastatur bekommt: ungeteilt immer, sonst die aktive Hälfte. */
  function hasKeys(sessionId: string): boolean {
    if (!second.value) return true
    return second.value.active === (secondTerminalId.value === sessionId ? 'secondary' : 'primary')
  }

  function activateHalf(half: Half): void {
    dispatch({ type: 'activate', half })
  }

  /** Der Teiler steht jetzt bei `left` Prozent der Breite, von links gemessen. */
  function moveDivider(left: number): void {
    divider.value = split.resize(splitView.value, left).divider
  }

  function setDividerMoving(moving: boolean): void {
    dividerMoving.value = moving
  }

  /** Etwas schwebt über einer Randzone, oder mit `undefined` nicht mehr. Geteilt gibt es keine. */
  function hover(side: Side | undefined): void {
    if (!second.value) hovering.value = side
  }

  return {
    view,
    set,
    dispatch,
    activeId,
    readingId,
    previewPath,
    newSessionShown,
    list,
    workflowView,
    epic,
    splitView,
    secondPath,
    secondSession,
    secondTerminalId,
    layout,
    shares,
    primaryHasKeys,
    activeHalf,
    hasKeys,
    activateHalf,
    dividerMoving,
    moveDivider,
    setDividerMoving,
    hover
  }
})
