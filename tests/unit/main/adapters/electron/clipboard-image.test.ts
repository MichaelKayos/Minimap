import { expect, it, vi } from 'vitest'
import { electronClipboard } from '@src/main/adapters/electron/clipboard'

const write = vi.hoisted(() => vi.fn<(items: { data: Record<string, Blob> }[]) => Promise<void>>())
vi.mock('electron', () => ({
  clipboard: { write },
  ClipboardItem: class {
    data: Record<string, Blob>
    constructor(data: Record<string, Blob>) {
      this.data = data
    }
  }
}))

it('übergibt genau einen PNG-Eintrag an Electron', async () => {
  const data = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
  await electronClipboard({ error: vi.fn() }).writeImage(data)
  expect(write).toHaveBeenCalledOnce()
  const items = write.mock.calls[0]![0]
  expect(items).toHaveLength(1)
  expect(Object.keys(items[0]!.data)).toEqual(['image/png'])
  const png = items[0]!.data['image/png']!
  expect(png.type).toBe('image/png')
  expect(new Uint8Array(await png.arrayBuffer())).toEqual(data)
})
