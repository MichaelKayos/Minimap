import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { CanvasState } from '@src/shared/canvas/model'
import { contract } from '@src/shared/contract'
import { useWhiteboardPreviewsStore } from '@src/renderer/src/stores/whiteboard-previews'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'

/** Vorschauen der Whiteboard-Kacheln: einmal gelesen, höchstens vier zugleich, alte Antworten verfallen (whiteboards/03). */

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

const empty: CanvasState = { kind: 'text', text: '{"nodes":[],"edges":[]}', hash: 'h' }

/** Antworten, die der Test selbst freigibt. */
function heldReads() {
  const waiting: { path: string; release(state: CanvasState): void }[] = []
  api.answer(
    contract.whiteboardLibrary.read,
    ({ path }) => new Promise<CanvasState>((resolve) => waiting.push({ path, release: resolve }))
  )
  return waiting
}

describe('whiteboard-previews', () => {
  it('liest jedes Board nur einmal und höchstens vier zugleich', async () => {
    const waiting = heldReads()
    const previews = useWhiteboardPreviewsStore()
    for (const n of [1, 2, 3, 4, 5, 6]) previews.request({ scope: 'project', path: `${n}.canvas` })
    previews.request({ scope: 'project', path: '1.canvas' })
    await flushPromises()
    expect(waiting.map((read) => read.path)).toEqual(['1.canvas', '2.canvas', '3.canvas', '4.canvas'])
    waiting[0]!.release(empty)
    await flushPromises()
    expect(waiting).toHaveLength(5)
    expect(previews.previewOf({ scope: 'project', path: '1.canvas' })).toEqual({ kind: 'blank' })
    previews.request({ scope: 'project', path: '1.canvas' })
    await flushPromises()
    expect(waiting).toHaveLength(5)
  })

  it('nach `clear` zählt eine alte Antwort nicht mehr', async () => {
    const waiting = heldReads()
    const previews = useWhiteboardPreviewsStore()
    previews.request({ scope: 'project', path: 'a.canvas' })
    await flushPromises()
    previews.clear()
    waiting[0]!.release({ kind: 'unavailable', reason: 'missing' })
    await flushPromises()
    expect(previews.previewOf({ scope: 'project', path: 'a.canvas' })).toBeUndefined()
  })

  it('`refresh` während des Lesens liest danach noch einmal', async () => {
    const waiting = heldReads()
    const previews = useWhiteboardPreviewsStore()
    previews.request({ scope: 'personal', path: 'a.canvas' })
    await flushPromises()
    previews.refresh({ scope: 'personal', path: 'a.canvas' })
    waiting[0]!.release({ kind: 'unavailable', reason: 'missing' })
    await flushPromises()
    expect(waiting).toHaveLength(2)
    waiting[1]!.release(empty)
    await flushPromises()
    expect(previews.previewOf({ scope: 'personal', path: 'a.canvas' })).toEqual({ kind: 'blank' })
  })
})
