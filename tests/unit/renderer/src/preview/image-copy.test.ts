import { it, expect, vi } from 'vitest'
import { picturePng } from '@src/renderer/src/preview/image-copy'

function picture(width: number, height: number) {
  const element = document.createElement('img')
  Object.defineProperties(element, { naturalWidth: { value: width }, naturalHeight: { value: height } })
  return { element, blob: new Blob(['<svg/>'], { type: 'image/svg+xml' }), url: 'blob:bild', alt: 'Karte', title: '' }
}

it('lehnt ungeladene oder zu große Bilder vor der Umwandlung ab', async () => {
  const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
  try {
    for (const image of [picture(0, 40), picture(40, 0), picture(4097, 4096)]) {
      expect(await picturePng(image)).toBeUndefined()
    }
    expect(canvas).not.toHaveBeenCalled()
    canvas.mockReturnValue(null)
    expect(await picturePng(picture(4096, 4096))).toBeUndefined()
    expect(canvas).toHaveBeenCalledExactlyOnceWith('2d')
  } finally {
    canvas.mockRestore()
  }
})

it('kopiert nur die gerasterten Pixel eines SVG und verwirft fehlgeschlagene PNG-Ausgaben', async () => {
  const image = picture(40, 20)
  const canvas = document.createElement('canvas')
  const drawImage = vi.fn()
  Object.defineProperty(canvas, 'getContext', { value: () => ({ drawImage }) })
  const create = vi.spyOn(document, 'createElement').mockReturnValue(canvas as never)
  try {
    const png = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' })
    const encode = vi
      .spyOn(canvas, 'toBlob')
      .mockImplementationOnce((callback) => callback(png))
      .mockImplementationOnce((callback) => callback(null))
    expect(await picturePng(image)).toEqual(new Uint8Array([137, 80, 78, 71]))
    expect(create).toHaveBeenCalledWith('canvas')
    expect([canvas.width, canvas.height]).toEqual([40, 20])
    expect(drawImage).toHaveBeenCalledExactlyOnceWith(image.element, 0, 0, 40, 20)
    expect(encode).toHaveBeenCalledWith(expect.any(Function), 'image/png')
    expect(await picturePng(image)).toBeUndefined()
  } finally {
    create.mockRestore()
  }
})
