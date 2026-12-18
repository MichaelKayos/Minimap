import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref, shallowRef } from 'vue'
import { useExplorerViewport } from '@src/renderer/src/composables/use-explorer-viewport'
import { ROW_HEIGHT } from '@src/renderer/src/explorer/explorer-view'
import type { ExplorerRow } from '@src/renderer/src/stores/explorer'

const entry = (path: string): ExplorerRow =>
  ({ kind: 'file', path, name: path, depth: 0, expandable: false, expanded: false }) as ExplorerRow

function setup(count = 200) {
  const rows = shallowRef<ExplorerRow[]>(Array.from({ length: count }, (_, index) => entry(`f${index}.md`)))
  const scroller = { scrollTop: 0, clientHeight: 10 * ROW_HEIGHT }
  const active = ref<string>()
  const reveal = ref<string>()
  const complete = ref(false)
  const endReveal = vi.fn(() => (reveal.value = undefined))
  const viewport = useExplorerViewport({
    rows: () => rows.value,
    scroller: () => scroller,
    active: () => active.value,
    reveal: () => reveal.value,
    complete: () => complete.value,
    endReveal
  })
  return { viewport, rows, scroller, active, reveal, complete, endReveal }
}

describe('useExplorerViewport (Ausschnitt und Cursor des Datei-Baums)', () => {
  it('zeichnet nur den Ausschnitt; vor der ersten Messung liest es Höhe und Stelle vom Element', () => {
    const { viewport, scroller } = setup()
    expect(viewport.visible.value.length).toBeLessThan(200)
    scroller.scrollTop = 3 * ROW_HEIGHT
    viewport.measureNow()
    expect(viewport.height.value).toBe(10 * ROW_HEIGHT)
    expect(viewport.scrollTop.value).toBe(3 * ROW_HEIGHT)
  })

  it('rollt eine Datei erst ins Bild, wenn alle Ordner gelesen sind', async () => {
    const { viewport, scroller, reveal, complete, endReveal } = setup()
    viewport.measure()
    reveal.value = 'f150.md'
    await nextTick()
    expect(scroller.scrollTop).toBe(0)
    complete.value = true
    await nextTick()
    expect(scroller.scrollTop).toBeGreaterThan(100 * ROW_HEIGHT)
    expect(viewport.scrollTop.value).toBe(scroller.scrollTop)
    expect(endReveal).toHaveBeenCalled()
  })

  it('folgt der Datei in der Vorschau; wer sie verlässt, will nicht mehr dorthin', async () => {
    const { viewport, active, reveal, endReveal } = setup()
    reveal.value = 'f9.md'
    active.value = 'f3.md'
    await nextTick()
    expect(viewport.cursorPath.value).toBe('f3.md')
    expect(endReveal).toHaveBeenCalled()
  })

  it('der Cursor zieht auf die nächste Zeile und rollt sie ins Bild; der Screenreader kennt sie', () => {
    const { viewport, scroller } = setup()
    viewport.measure()
    viewport.moveCursor(20, 1)
    expect(viewport.cursorPath.value).toBe('f20.md')
    expect(scroller.scrollTop).toBe(21 * ROW_HEIGHT - 10 * ROW_HEIGHT)
    expect(viewport.activeDescendant.value).toBe('explorer-row-20')
  })

  it('wird der Baum kürzer, liest es die Stelle neu', async () => {
    const { viewport, rows, scroller } = setup()
    scroller.scrollTop = 42
    rows.value = rows.value.slice(0, 10)
    await nextTick()
    expect(viewport.scrollTop.value).toBe(42)
  })
})
