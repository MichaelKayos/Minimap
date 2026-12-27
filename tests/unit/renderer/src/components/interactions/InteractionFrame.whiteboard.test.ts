// app-whiteboards/04: Die native Ansicht der Seite läge über dem Whiteboard und nähme seine Klicks.
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import { useWhiteboardStore } from '@src/renderer/src/stores/whiteboard'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const item: FrameItem = {
  interactionId: 'i1',
  version: 1,
  title: 'Navigation vergleichen',
  sessionId: sid('s1'),
  state: 'pending',
  question: { id: 'layout', options: [{ id: 'side', label: 'Seitenleiste' }] },
  shownHere: true,
  guestReady: true
}

enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 200))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('die Seite einer Interaktion ist verborgen, solange das Whiteboard an ist, auch mit dem Laserpointer', async () => {
  const api = createFakeApi()
  api.answer(interactions.open, () => ({ tabId: 'g1' }))
  mountWithApp(InteractionFrame, { props: { item }, attach: true, api })
  await flushPromises()
  const whiteboard = useWhiteboardStore()
  const hidden = () => 'shown' in api.interactions.reportBounds.mock.calls.at(-1)![0]
  expect(hidden()).toBe(false)
  whiteboard.toggle()
  await flushPromises()
  expect([whiteboard.blocking, hidden()]).toEqual([false, true])
  whiteboard.toggle()
  await flushPromises()
  expect(hidden()).toBe(false)
})
