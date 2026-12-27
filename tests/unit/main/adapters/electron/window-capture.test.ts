/**
 * Der Adapter `electronWindowCapture` (agenten-zugriff/09, Spike 03) mit nachgebautem Fenster, Views und
 * `nativeImage`: Konformität des Ports, dazu was nur Electron betrifft: Frist bei hängender Aufnahme, verborgene
 * (eingefrorene) Gäste, leere oder unpassende Bilder, Würfe, Verkleinern nur wenn nötig.
 */
import { describe, expect, it, vi } from 'vitest'
import type { Bitmap } from '@src/shared/agent-api/glance'
import { fakePng, solidBitmap, type FakeWindow } from '@tests/fakes/window-capture'
import { windowCaptureConformance } from './window-capture-conformance'

vi.mock('electron', async () => (await import('./guest-electron-fake')).electronModule)

const { electronWindowCapture } = await import('@src/main/adapters/electron/window-capture')

/** Ein Bild wie von `capturePage()`: Maße in Gerätepixeln, Bitmap als Buffer. */
const imageOf = (bitmap: Bitmap) => ({
  isEmpty: () => false,
  getSize: () => ({ width: bitmap.width, height: bitmap.height }),
  toBitmap: () => Buffer.from(bitmap.data)
})

const never = () => new Promise<never>(() => {})

interface Child {
  webContents: { capturePage: () => Promise<unknown> }
  getVisible: () => boolean
  getBounds: () => { x: number; y: number; width: number; height: number }
}

function electronWindow(window: FakeWindow, extra: Child[] = []) {
  const children: Child[] = (window.guests ?? []).map((guest) => ({
    webContents: {
      capturePage: async () => (guest.bitmap ? imageOf(guest.bitmap) : Promise.reject(new Error('weg')))
    },
    getVisible: () => true,
    getBounds: () => guest.bounds
  }))
  return {
    isDestroyed: () => false,
    isVisible: () => window.state !== 'hidden',
    isMinimized: () => window.state === 'minimized',
    getContentBounds: () => ({ x: 0, y: 0, width: window.width / window.scale, height: window.height / window.scale }),
    webContents: {
      capturePage: vi.fn(async () => {
        if (window.fails) throw new Error('kaputt')
        return imageOf(solidBitmap(window.width, window.height))
      })
    },
    contentView: { children: [...children, ...extra] }
  }
}

const images = {
  createFromBitmap: vi.fn((_buffer: Buffer, size: { width: number; height: number }) => ({
    toPNG: () => Buffer.from(fakePng(size)),
    resize: vi.fn((to: { width: number; height: number }) => ({ toPNG: () => Buffer.from(fakePng(to)) }))
  }))
}

function adapter(windows: Record<number, ReturnType<typeof electronWindow>>, limitMs = 3000) {
  return electronWindowCapture({ windowOf: (pageId) => windows[pageId] as never, limitMs, images: images as never })
}

windowCaptureConformance('Electron', (windows) =>
  adapter(Object.fromEntries(Object.entries(windows).map(([id, window]) => [id, electronWindow(window)])))
)

describe('Adapter WindowCapture mit Electron', () => {
  it('fragt ein verborgenes Fenster nicht (im Tray hinge capturePage)', async () => {
    const window = electronWindow({ width: 10, height: 10, scale: 1, state: 'hidden' })
    await expect(adapter({ 1: window }).shoot(1)).resolves.toEqual({ reason: 'window-hidden' })
    expect(window.webContents.capturePage).not.toHaveBeenCalled()
  })

  it('hängt die Aufnahme des Fensters, endet sie nach der Frist mit capture-failed', async () => {
    const window = electronWindow({ width: 10, height: 10, scale: 1 })
    window.webContents.capturePage.mockImplementation(never)
    await expect(adapter({ 1: window }, 20).shoot(1)).resolves.toEqual({ reason: 'capture-failed' })
  })

  it('hängt ein Gast, fehlt nur er; ein verborgener (eingefrorener) Gast wird nicht aufgenommen', async () => {
    const hidden = vi.fn(async () => imageOf(solidBitmap(4, 4)))
    const window = electronWindow({ width: 40, height: 40, scale: 2 }, [
      {
        webContents: { capturePage: never },
        getVisible: () => true,
        getBounds: () => ({ x: 1, y: 1, width: 4, height: 4 })
      },
      {
        webContents: { capturePage: hidden },
        getVisible: () => false,
        getBounds: () => ({ x: 0, y: 0, width: 2, height: 2 })
      }
    ])
    const shot = await adapter({ 1: window }, 20).shoot(1)
    expect(shot).toMatchObject({
      scale: 2,
      guests: [{ bounds: { x: 1, y: 1, width: 4, height: 4 }, bitmap: undefined }]
    })
    expect(hidden).not.toHaveBeenCalled()
  })

  it('ein leeres Bild oder eines, dessen Bitmap nicht zu den Maßen passt, ist capture-failed', async () => {
    const empty = electronWindow({ width: 10, height: 10, scale: 1 })
    empty.webContents.capturePage.mockResolvedValue({ ...imageOf(solidBitmap(10, 10)), isEmpty: () => true })
    const padded = electronWindow({ width: 10, height: 10, scale: 1 })
    padded.webContents.capturePage.mockResolvedValue({
      ...imageOf(solidBitmap(10, 10)),
      getSize: () => ({ width: 5, height: 5 })
    })
    await expect(adapter({ 1: empty }).shoot(1)).resolves.toEqual({ reason: 'capture-failed' })
    await expect(adapter({ 1: padded }).shoot(1)).resolves.toEqual({ reason: 'capture-failed' })
  })

  it('ein Wurf irgendwo ist capture-failed, nie eine Ausnahme', async () => {
    const window = electronWindow({ width: 10, height: 10, scale: 1 })
    window.getContentBounds = () => {
      throw new Error('zerstört')
    }
    await expect(adapter({ 1: window }).shoot(1)).resolves.toEqual({ reason: 'capture-failed' })
    images.createFromBitmap.mockImplementationOnce(() => {
      throw new Error('kein Speicher')
    })
    await expect(adapter({}).encodePng(solidBitmap(2, 2), { width: 2, height: 2 })).resolves.toEqual({
      reason: 'capture-failed'
    })
  })

  it('verkleinert nur, wenn die Größe abweicht, mit quality best', async () => {
    images.createFromBitmap.mockClear()
    await adapter({}).encodePng(solidBitmap(20, 10), { width: 10, height: 5 })
    const made = images.createFromBitmap.mock.results[0]?.value as { resize: ReturnType<typeof vi.fn> }
    expect(made.resize).toHaveBeenCalledWith({ width: 10, height: 5, quality: 'best' })
    await adapter({}).encodePng(solidBitmap(20, 10), { width: 20, height: 10 })
    const same = images.createFromBitmap.mock.results[1]?.value as { resize: ReturnType<typeof vi.fn> }
    expect(same.resize).not.toHaveBeenCalled()
  })
})
