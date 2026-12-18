import { computed, ref, watch } from 'vue'
import { nextSelectable, scrollTopToShow } from '../explorer/explorer-navigation'
import { cursorRowIndex, firstRendered, renderedCount, revealScrollTop, ROW_HEIGHT } from '../explorer/explorer-view'
import type { ExplorerRow } from '../stores/explorer'

/** Was der Ausschnitt vom Element liest, das scrollt; in Tests ein schlichtes Objekt. */
interface ScrollBox {
  scrollTop: number
  clientHeight: number
}

interface ViewportInputs {
  rows: () => readonly ExplorerRow[]
  scroller: () => ScrollBox | null | undefined
  /** Die Datei in der Vorschau. */
  active: () => string | undefined
  /** Wohin der Baum rollen soll (`revealPath`). */
  reveal: () => string | undefined
  /** Alle Ordner sind gelesen. */
  complete: () => boolean
  endReveal: () => void
}

/**
 * Ausschnitt und Cursor des Datei-Baums (infrastructure/24). Nur die sichtbaren Zeilen entstehen im
 * Dokument: Ein Ordner wie `node_modules` hat leicht Tausende. Der Baum behält den Fokus beim
 * Scrollen, auch wenn dabei einzelne Zeilen ersetzt werden. Eine Datei, die ins Bild soll, rollt
 * erst hinein, wenn alle Ordner gelesen sind: Später eintreffende Listen darüber schöben die Zeile
 * sonst wieder aus dem Blick. Wer die Vorschau der Datei verlässt, bevor sie im Baum ankommt, will
 * nicht mehr dorthin.
 */
export function useExplorerViewport(inputs: ViewportInputs) {
  const scrollTop = ref(0)
  const height = ref(0)
  const cursorPath = ref<string>()
  const first = computed(() => firstRendered(scrollTop.value, height.value, inputs.rows().length))
  const visible = computed(() => inputs.rows().slice(first.value, first.value + renderedCount(height.value)))
  const cursorIndex = computed(() =>
    cursorRowIndex(visible.value, first.value, scrollTop.value, height.value, cursorPath.value ?? inputs.active())
  )
  /** Die Zeile unter dem Cursor für Screenreader. */
  const activeDescendant = computed(() =>
    cursorIndex.value === undefined ? undefined : `explorer-row-${cursorIndex.value}`
  )

  // Wird der Baum kürzer, schiebt der Browser die Stelle nach oben, ohne das immer zu melden.
  watch(
    () => inputs.rows().length,
    () => (scrollTop.value = inputs.scroller()?.scrollTop ?? 0),
    { flush: 'post' }
  )

  watch(
    () => [inputs.reveal(), inputs.rows(), inputs.complete(), height.value] as const,
    ([path, rows, complete]) => {
      const element = inputs.scroller()
      if (path === undefined || !complete || !element?.clientHeight) return
      const index = rows.findIndex((row) => row.kind !== 'note' && row.path === path)
      if (index < 0) return
      const target = revealScrollTop(index, element.scrollTop, element.clientHeight)
      if (target !== undefined) {
        element.scrollTop = target
        scrollTop.value = element.scrollTop
      }
      inputs.endReveal()
    },
    { flush: 'post' }
  )

  watch(inputs.active, (path) => {
    if (path !== undefined) cursorPath.value = path
    if (path !== inputs.reveal()) inputs.endReveal()
  })

  /** Die Höhe nach einer Meldung des ResizeObserver. */
  function measure(): void {
    height.value = inputs.scroller()?.clientHeight ?? 0
  }

  /**
   * Die erste Taste kann vor der ersten Meldung des ResizeObserver kommen: Dann sind Höhe und
   * Stelle noch 0 und der Cursor nicht berechenbar. Das Element ist aber schon gemessen, also von
   * dort lesen.
   */
  function measureNow(): void {
    const element = inputs.scroller()
    if (!element || height.value > 0) return
    height.value = element.clientHeight
    scrollTop.value = element.scrollTop
  }

  /** Setzt den Cursor auf die nächste wählbare Zeile ab `index` und rollt sie ins Bild. */
  function moveCursor(index: number, step: number): void {
    const element = inputs.scroller()
    if (!element) return
    const rows = inputs.rows()
    const next = nextSelectable(rows, index, step)
    if (next === undefined) return
    cursorPath.value = rows[next]!.path
    element.scrollTop = scrollTopToShow(next, element.scrollTop, element.clientHeight, ROW_HEIGHT)
    scrollTop.value = element.scrollTop
  }

  return {
    scrollTop,
    height,
    cursorPath,
    first,
    visible,
    cursorIndex,
    activeDescendant,
    measure,
    measureNow,
    moveCursor
  }
}
