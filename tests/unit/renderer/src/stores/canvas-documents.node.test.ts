import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import type { CanvasSaveResult } from '@src/shared/canvas/model'
import { useCanvasDocumentsStore } from '@src/renderer/src/stores/canvas-documents'

/** Ein offener Entwurf wird geschrieben, bevor ein Board übertragen wird (whiteboards/07). */

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

const source = { scope: 'personal', path: 'Idee.canvas' } as const
const text = `${JSON.stringify({ nodes: [], edges: [] })}\n`

function dirtyDocument() {
  const held = useCanvasDocumentsStore().acquire(source)
  held.document.receive({ kind: 'text', text, hash: 'h0' })
  held.document.apply((doc) => ({
    ...doc,
    nodes: [{ id: 'n', type: 'text', text: 'neu', x: 0, y: 0, width: 10, height: 10 }]
  }))
  expect(held.document.dirty.value).toBe(true)
  return held
}

describe('settle', () => {
  it('ist ohne offenes Dokument sofort erledigt und schreibt nichts', async () => {
    expect(await useCanvasDocumentsStore().settle(source)).toBe(true)
    expect(api.whiteboardLibrary.save).not.toHaveBeenCalled()
  })

  it('schreibt einen ungeschriebenen Entwurf gegen den gelesenen Stand', async () => {
    api.answer(contract.whiteboardLibrary.save, (): CanvasSaveResult => ({ kind: 'saved', hash: 'h1' }))
    const held = dirtyDocument()

    expect(await useCanvasDocumentsStore().settle(source)).toBe(true)
    expect(api.whiteboardLibrary.save).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'personal', path: 'Idee.canvas', baseHash: 'h0' })
    )
    expect(held.document.dirty.value).toBe(false)
  })

  it('meldet einen Entwurf, der sich nicht schreiben lässt', async () => {
    api.answer(contract.whiteboardLibrary.save, (): CanvasSaveResult => ({
      kind: 'failed',
      reason: 'locked',
      entry: 'Idee.canvas'
    }))
    dirtyDocument()

    expect(await useCanvasDocumentsStore().settle(source)).toBe(false)
  })
})
