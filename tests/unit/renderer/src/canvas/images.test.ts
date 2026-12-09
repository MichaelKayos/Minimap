import { describe, expect, it, vi } from 'vitest'
import type { CanvasFilePreview } from '../../../../../src/shared/contract/canvas'
import { createImageUrls } from '../../../../../src/renderer/src/canvas/images'

const image = (data: Uint8Array): CanvasFilePreview =>
  ({ path: 'p', preview: { kind: 'image', mimeType: 'image/png', data } }) as CanvasFilePreview
const text: CanvasFilePreview = {
  path: 'p',
  preview: { kind: 'text', text: 'x', truncated: false, hash: 'h' }
} as CanvasFilePreview

function setup() {
  let counter = 0
  const create = vi.fn((_blob: Blob) => `blob:${++counter}`)
  const revoke = vi.fn()
  return { urls: createImageUrls(create, revoke), create, revoke }
}

describe('createImageUrls', () => {
  it('legt für jedes Bild eine Adresse an und meldet alle', () => {
    const { urls, create } = setup()
    expect(
      urls.sync({ 'a.png': image(new Uint8Array([1])), 'b.png': image(new Uint8Array([2])), 'n.md': text })
    ).toEqual({
      'a.png': 'blob:1',
      'b.png': 'blob:2'
    })
    expect(create).toHaveBeenCalledTimes(2)
    expect(create.mock.calls[0]![0].type).toBe('image/png')
  })
  it('meldet nichts, wenn sich nichts geändert hat', () => {
    const { urls, create } = setup()
    const files = { 'a.png': image(new Uint8Array([1])) }
    urls.sync(files)
    expect(urls.sync({ ...files })).toBeUndefined()
    expect(create).toHaveBeenCalledTimes(1)
  })
  it('gibt die Adresse frei, wenn die Daten wechseln, und legt eine neue an', () => {
    const { urls, revoke } = setup()
    urls.sync({ 'a.png': image(new Uint8Array([1])) })
    expect(urls.sync({ 'a.png': image(new Uint8Array([1])) })).toEqual({ 'a.png': 'blob:2' })
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:1')
  })
  it('gibt die Adresse frei und meldet leer, wenn das Bild fortfällt oder keins mehr ist', () => {
    const { urls, revoke } = setup()
    urls.sync({ 'a.png': image(new Uint8Array([1])), 'b.png': image(new Uint8Array([2])) })
    expect(urls.sync({ 'b.png': text })).toEqual({})
    expect(revoke.mock.calls.map((c) => c[0]).sort()).toEqual(['blob:1', 'blob:2'])
  })
  it('gibt mit `clear` alles frei, und danach gibt es neue Adressen', () => {
    const { urls, revoke } = setup()
    const files = { 'a.png': image(new Uint8Array([1])) }
    urls.sync(files)
    urls.clear()
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:1')
    expect(urls.sync(files)).toEqual({ 'a.png': 'blob:2' })
  })
})
