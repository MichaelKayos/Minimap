import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { Content } from '@src/renderer/src/frame/layout'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useViewStore } from '@src/renderer/src/stores/view'

/** Ein Ziehen, das der Nutzer mit Esc abbricht: Der Browser meldet `dragend` ohne `drop` (übernommen aus main, 14b). */

const file = (path: string): Content => ({ kind: 'file', path })

beforeEach(() => {
  vi.useFakeTimers()
  fakeApi()
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

it('ein abgebrochenes Ziehen an den äußeren Rand ändert weder Teilung noch aktives Feld', () => {
  const view = useViewStore()
  const drag = useDragStore()
  void view.navigate({ type: 'show', content: file('a.md') })
  void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
  view.activate('p1')
  const layout = structuredClone(view.layout)
  const active = view.activePane

  drag.fileDragStarted('c.md')
  vi.runAllTimers()
  drag.hoverEdge({ pane: 'root', edge: 'right' })
  expect(view.hovering).toEqual({ pane: 'root', edge: 'right' })

  drag.fileDragEnded()

  expect(view.hovering).toBeUndefined()
  expect(view.layout).toEqual(layout)
  expect(view.activePane).toBe(active)
})
