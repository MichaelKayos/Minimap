import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyBoard, QUICK_STYLE, withStroke, type Board } from '@src/shared/whiteboard/board'
import { usePageKey } from '@src/renderer/src/composables/use-page-key'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWhiteboardStartStore } from '@src/renderer/src/stores/whiteboard-start'
import { useWhiteboardStore } from '@src/renderer/src/stores/whiteboard'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { sid } from '@tests/fakes/session-id'

const STARTING = '{"kind":"starting"}'
const drawing = (at: number): Board =>
  withStroke(emptyBoard, { tool: 'pen', points: [at, 0, 9, 9], color: '#fff', ...QUICK_STYLE })
type Answer = Awaited<ReturnType<FakeApi['newSession']['start']>>
let api: FakeApi

beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  useWhiteboardStartStore()
})

/** Startet und hält die Antwort zurück, bis `finish` sie gibt. */
function start() {
  let finish = (_answer: Answer): void => {}
  api.newSession.start.mockReturnValue(new Promise<Answer>((resolve) => (finish = resolve)))
  const done = useNewSessionStore().startNewSession({ folder: '', name: 'a', prompt: 'b' })
  return async (answer: Answer) => {
    finish(answer)
    await done
    await flushPromises()
  }
}

describe('Whiteboard einer startenden Session', () => {
  it('zieht mit der Session um; der nächste Start beginnt leer', async () => {
    const store = useWhiteboardStore()
    const finish = start()
    await flushPromises()
    expect(useViewStore().view.kind).toBe('starting')
    const drawn = drawing(1)
    store.draw(STARTING, drawn)
    await finish({ ok: true, sessionId: sid('neu') })
    const { current, keyOf } = usePageKey()
    expect(current.value.view.kind).toBe('open')
    expect(store.boardOf(keyOf(current.value))).toBe(drawn)
    expect(store.boardOf(STARTING)).toBeUndefined()
  })

  it('kommt keine Session, ist die Zeichnung fort, sobald man den gescheiterten Start verlässt', async () => {
    const store = useWhiteboardStore()
    const finish = start()
    await flushPromises()
    store.draw(STARTING, drawing(1))
    await finish({ ok: false, failure: { kind: 'cli-failed', message: 'nein' } })
    expect(store.boardOf(STARTING)).toBeDefined()
    await useViewStore().navigate({ type: 'grid' })
    await flushPromises()
    expect(store.boardOf(STARTING)).toBeUndefined()
  })
})
