import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { browser } from '@src/shared/contract/browser'
import GuestSurface from '@src/renderer/src/components/browser/GuestSurface.vue'
import type { Viewport } from '@src/shared/browser'
import { useBrowserMarkingStore } from '@src/renderer/src/stores/browser-marking'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import { useWhiteboardStore } from '@src/renderer/src/stores/whiteboard'
import { mountWithApp } from '@tests/unit/mount'

let observed: (() => void) | undefined
const ratio: { listeners: (() => void)[] } = { listeners: [] }
let box = { x: 220, y: 124, width: 600, height: 480 }
let queued: (() => void)[] = []

/** Lässt einen Frame laufen: die angemeldeten `requestAnimationFrame` und was danach wartet. */
async function frame(): Promise<void> {
  const now = queued
  queued = []
  for (const callback of now) callback()
  await flushPromises()
}

beforeEach(() => {
  ratio.listeners = []
  box = { x: 220, y: 124, width: 600, height: 480 }
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        observed = callback
      }
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({
    addEventListener: (_type: string, listener: () => void) => ratio.listeners.push(listener),
    removeEventListener: () => {}
  }))
  queued = []
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) => queued.push(callback))
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ ...box }) as DOMRect)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mountSurface(hidden = false, viewport: Viewport = { preset: 'fit' }, inDialog = false) {
  const mounted = mountWithApp(GuestSurface, { props: { tabId: 't1', hidden, viewport, inDialog }, attach: true })
  mounted.api.answer(browser.freeze, () => ({
    frozenId: 'f1',
    documentEpoch: 1,
    viewport: { width: 1200, height: 960 },
    jpeg: new Uint8Array([0xff, 0xd8])
  }))
  return mounted
}

const reports = (api: ReturnType<typeof mountSurface>['api']) =>
  api.browser.reportBounds.mock.calls.map(([report]) => report)

describe('Gastfläche: Rechteck mit Generation (design-studio/09)', () => {
  it('meldet ihr Rechteck in CSS-Pixeln ohne Zoom bei ResizeObserver, resize und Wechsel von devicePixelRatio', async () => {
    const { api, wrapper } = mountSurface()
    await flushPromises()
    box = { ...box, width: 640 }
    observed?.()
    window.dispatchEvent(new Event('resize'))
    for (const listener of [...ratio.listeners]) listener()
    const sent = reports(api)
    expect(sent.at(0)).toEqual({ tabId: 't1', generation: 1, rect: { x: 220, y: 124, width: 600, height: 480 } })
    expect(sent.at(-1)).toMatchObject({ rect: { width: 640 } })
    expect(sent.length).toBeGreaterThanOrEqual(4)
    const generations = sent.map((report) => report.generation)
    expect(generations).toEqual([...generations].sort((a, b) => a - b))
    expect(new Set(generations).size).toBe(generations.length)
    wrapper.unmount()
    expect(reports(api).at(-1)).toMatchObject({ tabId: 't1', shown: false })
  })

  it('meldet verborgen, solange die Seite verdeckt ist oder keine Fläche hat', async () => {
    const { api, wrapper } = mountSurface(true)
    await flushPromises()
    expect(reports(api).at(-1)).toMatchObject({ shown: false })
    await wrapper.setProps({ hidden: false })
    expect(reports(api).at(-1)).toMatchObject({ rect: { width: 600 } })
    box = { ...box, width: 0 }
    observed?.()
    await flushPromises()
    expect(reports(api).at(-1)).toMatchObject({ shown: false })
  })
})

describe('Gastfläche: Einfrieren unter Flächen der App (design-studio/09)', () => {
  it('friert bei einem Dialog ein, malt das Bild und verbirgt; beim Schließen taut sie auf, das Bild geht zwei Frames später', async () => {
    const { api, wrapper } = mountSurface()
    await flushPromises()
    const overlay = useOverlaysStore().open('dialog')
    await flushPromises()
    expect(api.browser.freeze).toHaveBeenCalledWith({ tabId: 't1' })
    expect(wrapper.find('img').exists()).toBe(true)
    expect(api.browser.hide).not.toHaveBeenCalled()
    await frame()
    expect(api.browser.hide).toHaveBeenCalledWith({ tabId: 't1', frozenId: 'f1' })
    useOverlaysStore().close(overlay)
    await flushPromises()
    expect(api.browser.thaw).toHaveBeenCalledWith({ tabId: 't1' })
    await frame()
    expect(wrapper.find('img').exists()).toBe(true)
    await frame()
    expect(wrapper.find('img').exists()).toBe(false)
  })

  it('friert auch unter einem HTML-Menü und der Schublade ein, nicht ohne Fläche (natives Menü)', async () => {
    const { api } = mountSurface()
    await flushPromises()
    expect(api.browser.freeze).not.toHaveBeenCalled()
    const menu = useOverlaysStore().open('menu')
    await flushPromises()
    expect(api.browser.freeze).toHaveBeenCalledTimes(1)
    useOverlaysStore().close(menu)
    await flushPromises()
    const drawer = useDrawerStore()
    drawer.narrow = true
    drawer.open = true
    await flushPromises()
    expect(api.browser.freeze).toHaveBeenCalledTimes(2)
  })

  it('verbirgt die View ohne Bild, wenn die Aufnahme abgewiesen wird, und meldet danach wieder ihr Rechteck', async () => {
    const { api, wrapper } = mountSurface()
    api.answer(browser.freeze, () => ({ reason: 'crashed' }))
    await flushPromises()
    const overlay = useOverlaysStore().open('dialog')
    await flushPromises()
    expect(reports(api).at(-1)).toMatchObject({ shown: false })
    expect(wrapper.find('img').exists()).toBe(false)
    useOverlaysStore().close(overlay)
    await flushPromises()
    expect(reports(api).at(-1)).toMatchObject({ rect: { width: 600 } })
  })
})

describe('Gastfläche: unter dem Whiteboard (app-whiteboards/04)', () => {
  it('steht vom Einschalten bis zum Ausschalten als Bild, auch beim Wechsel des Werkzeugs und unter einem Dialog', async () => {
    const { api } = mountSurface()
    const whiteboard = useWhiteboardStore()
    await flushPromises()
    whiteboard.toggle()
    await flushPromises()
    expect(whiteboard.tool).toBe('laser')
    expect(api.browser.freeze).toHaveBeenCalledTimes(1)
    await frame()
    expect(api.browser.hide).toHaveBeenCalledTimes(1)
    whiteboard.tool = 'pen'
    await flushPromises()
    const dialog = useOverlaysStore().open('dialog')
    await flushPromises()
    useOverlaysStore().close(dialog)
    whiteboard.tool = 'laser'
    await flushPromises()
    expect(api.browser.freeze).toHaveBeenCalledTimes(1)
    expect(api.browser.thaw).not.toHaveBeenCalled()
    whiteboard.close()
    await flushPromises()
    expect(api.browser.thaw).toHaveBeenCalledTimes(1)
  })

  it('die Gastseite in einem Dialog liegt darüber und bleibt bedienbar', async () => {
    const { api } = mountSurface(false, { preset: 'fit' }, true)
    await flushPromises()
    useOverlaysStore().open('dialog')
    useWhiteboardStore().toggle()
    await flushPromises()
    expect(api.browser.freeze).not.toHaveBeenCalled()
  })

  it('ändert sich ihr Rahmen, kommt ein neues Bild; ohne Whiteboard friert deshalb nichts ein', async () => {
    const { api } = mountSurface()
    await flushPromises()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const resize = async (width: number) => {
      box = { ...box, width }
      observed?.()
      await flushPromises()
      vi.advanceTimersByTime(200)
      await flushPromises()
      await frame()
      await frame()
    }
    await resize(620)
    expect(api.browser.freeze).not.toHaveBeenCalled()
    useWhiteboardStore().toggle()
    await flushPromises()
    await frame()
    await resize(640)
    expect(api.browser.thaw).toHaveBeenCalledTimes(1)
    expect(api.browser.freeze).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })
})

describe('Gastfläche: gescheiterte Aufnahme (app-whiteboards/04)', () => {
  /** Lässt die Wartezeit und die Frames mehrerer Versuche laufen. */
  async function settle(): Promise<void> {
    for (let step = 0; step < 10; step++) {
      vi.advanceTimersByTime(200)
      await flushPromises()
      await frame()
      await frame()
    }
  }

  /** Eine Fläche in Ruhe, deren nächste `failing` Aufnahmen scheitern. */
  async function failingSurface(failing: number) {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const mounted = mountSurface()
    await settle()
    let left = failing
    mounted.api.answer(browser.freeze, () =>
      left-- > 0
        ? { reason: 'failed' }
        : {
            frozenId: 'f1',
            documentEpoch: 1,
            viewport: { width: 1200, height: 960 },
            jpeg: new Uint8Array([0xff, 0xd8])
          }
    )
    return mounted
  }

  afterEach(() => {
    vi.useRealTimers()
  })

  it('unter dem Whiteboard folgt ein weiterer Versuch, bis das Bild steht', async () => {
    const { api, wrapper } = await failingSurface(2)
    useWhiteboardStore().toggle()
    await settle()
    expect(api.browser.freeze).toHaveBeenCalledTimes(3)
    expect(wrapper.find('img').exists()).toBe(true)
  })

  it('nach drei weiteren Versuchen ist Schluss; ein neuer Rahmen beginnt von vorn', async () => {
    const { api, wrapper } = await failingSurface(4)
    useWhiteboardStore().toggle()
    await settle()
    expect(api.browser.freeze).toHaveBeenCalledTimes(4)
    expect(wrapper.find('img').exists()).toBe(false)
    box = { ...box, width: 640 }
    observed?.()
    await settle()
    expect(wrapper.find('img').exists()).toBe(true)
  })

  it('unter einem Dialog ohne Whiteboard bleibt es bei einem Versuch', async () => {
    const { api } = await failingSurface(1)
    useOverlaysStore().open('dialog')
    await settle()
    expect(api.browser.freeze).toHaveBeenCalledTimes(1)
  })

  it('eine leere Aufnahme zeigt kein kaputtes Bild', async () => {
    const { api, wrapper } = mountSurface()
    api.answer(browser.freeze, () => ({
      frozenId: 'f1',
      documentEpoch: 1,
      viewport: { width: 1200, height: 960 },
      jpeg: new Uint8Array()
    }))
    await flushPromises()
    useOverlaysStore().open('dialog')
    await flushPromises()
    await frame()
    expect(api.browser.hide).toHaveBeenCalledTimes(1)
    expect(wrapper.find('img').exists()).toBe(false)
  })
})

describe('Gastfläche: Viewport (design-studio/12)', () => {
  it('„An Fläche anpassen“ füllt die Fläche ohne Layoutgröße und nennt die Größe mit „angepasst“', async () => {
    const { api, wrapper } = mountSurface()
    await flushPromises()
    expect(reports(api).at(-1)).toEqual({ tabId: 't1', generation: expect.any(Number), rect: box })
    expect(wrapper.find('[data-guest-surface]').attributes('style')).toContain('width: 600px')
    expect(wrapper.find('.frame-meta').text()).toBe('600 × 480 · angepasst')
  })

  it('ein Preset breiter als die Fläche: verkleinerter Rahmen, Layoutgröße im Bericht, Maßstab als Zahl', async () => {
    const { api, wrapper } = mountSurface(false, { preset: 'desktop' })
    await flushPromises()
    // 600 × 480 Platz: 1440 × 900 passt mit min(600 / 1440, 480 / 900) = 0,4166….
    expect(wrapper.find('.frame-meta').text()).toBe('1440 × 900 · 41 %')
    expect(wrapper.find('[data-guest-surface]').attributes('style')).toContain('width: 600px')
    expect(reports(api).at(-1)).toMatchObject({ layout: { width: 1440, height: 900 } })
    expect(useBrowserTabsStore().frames.size).toBe(0)
  })

  it('ein Preset, das passt, zeigt keinen Maßstab; ein neuer Viewport meldet sofort die neue Layoutgröße', async () => {
    box = { x: 220, y: 124, width: 1000, height: 900 }
    const { api, wrapper } = mountSurface(false, { preset: 'mobile' })
    await flushPromises()
    expect(wrapper.find('.frame-meta').text()).toBe('390 × 844')
    expect(reports(api).at(-1)).toMatchObject({ layout: { width: 390, height: 844 } })
    await wrapper.setProps({ viewport: { preset: 'custom', width: 1920, height: 1080 } })
    expect(reports(api).at(-1)).toMatchObject({ layout: { width: 1920, height: 1080 } })
    expect(wrapper.find('.frame-meta').text()).toBe('1920 × 1080 · 52 %')
  })

  it('meldet den Rahmen eines offenen Tabs an den Store (Maßstab für die Markierungen)', async () => {
    const { wrapper } = mountSurface(false, { preset: 'desktop' })
    const store = useBrowserTabsStore()
    const tabId = (await store.newTab())!.id
    await wrapper.setProps({ tabId })
    expect(store.frames.get(tabId)).toMatchObject({ layout: { width: 1440, height: 900 } })
    expect(store.frames.get(tabId)?.scale).toBeCloseTo(600 / 1440, 9)
  })
})

describe('Gastfläche: Markieren über dem eingefrorenen Bild (design-studio/13)', () => {
  const marked = (backendNodeId: number, documentEpoch = 1) => ({
    backendNodeId,
    documentEpoch,
    box: { x: 100, y: 50, width: 200, height: 40 },
    anchor: {
      route: '/',
      viewport: { width: 1200, height: 960 },
      tag: 'button',
      role: 'button',
      name: 'Kunde anlegen',
      classes: [],
      ancestors: [],
      path: [],
      box: { x: 100, y: 50, width: 200, height: 40 },
      styles: {},
      keys: []
    }
  })

  async function marking() {
    const mounted = mountSurface()
    const tabs = useBrowserTabsStore()
    tabs.activeId = 't1'
    await flushPromises()
    tabs.setMode('elements')
    await flushPromises()
    await frame()
    return mounted
  }

  it('friert im Markiermodus ein und rechnet Zeigerpunkte mit der Layoutgröße des Bildes in CSS-Pixel der Seite um', async () => {
    const { api, wrapper } = await marking()
    expect(api.browser.freeze).toHaveBeenCalledWith({ tabId: 't1' })
    expect(api.browser.hide).toHaveBeenCalledWith({ tabId: 't1', frozenId: 'f1' })
    api.answer(browser.pick, () => marked(7))
    // Fläche 600 × 480 bei (220, 124), Seite 1200 × 960: Faktor 2.
    await wrapper.find('[data-marking-layer]').trigger('click', { clientX: 270, clientY: 144 })
    await flushPromises()
    expect(api.browser.pick).toHaveBeenCalledWith({ tabId: 't1', documentEpoch: 1, point: { x: 100, y: 40 } })
    expect(useBrowserMarkingStore().targets).toHaveLength(1)
    // Der Rahmen steht in Pixeln der Fläche: halb so groß wie in der Seite.
    expect(wrapper.find('.pick-box').attributes('style')).toContain('left: 50px')
    expect(wrapper.find('.pick-no').text()).toBe('1')
  })

  it('zeigt den Hover-Rahmen; die letzte Antwort gilt', async () => {
    const { api, wrapper } = await marking()
    api.answer(browser.hover, () => ({ backendNodeId: 7, box: { x: 0, y: 0, width: 40, height: 20 } }))
    await wrapper.find('[data-marking-layer]').trigger('pointermove', { clientX: 230, clientY: 130 })
    await frame()
    expect(api.browser.hover).toHaveBeenCalledWith({ tabId: 't1', documentEpoch: 1, point: { x: 20, y: 12 } })
    expect(wrapper.find('.pick-hover').exists()).toBe(true)
    await wrapper.find('[data-marking-layer]').trigger('pointerleave')
    expect(wrapper.find('.pick-hover').exists()).toBe(false)
  })

  it('friert nach einem veralteten Dokument neu ein und leert die Auswahl', async () => {
    const { api, wrapper } = await marking()
    api.answer(browser.pick, () => ({ reason: 'stale-document' }))
    await wrapper.find('[data-marking-layer]').trigger('click', { clientX: 270, clientY: 144 })
    await flushPromises()
    expect(api.browser.thaw).toHaveBeenCalledWith({ tabId: 't1' })
    await frame()
    await frame()
    expect(api.browser.freeze).toHaveBeenCalledTimes(2)
    expect(useBrowserMarkingStore().targets).toEqual([])
  })
})

describe('Gastfläche: Bereich aufziehen (design-studio/14)', () => {
  it('zieht einen Bereich in CSS-Pixeln der Seite auf, mit Größe als Zahl; unter 8 × 8 bleibt nichts', async () => {
    const mounted = mountSurface()
    const tabs = useBrowserTabsStore()
    tabs.activeId = 't1'
    await flushPromises()
    tabs.setMode('area')
    await flushPromises()
    await frame()
    const layer = mounted.wrapper.find('[data-marking-layer]')
    // Faktor 2 zwischen Fläche (600 × 480) und Seite (1200 × 960).
    await layer.trigger('pointerdown', { clientX: 230, clientY: 134, pointerId: 1 })
    await layer.trigger('pointermove', { clientX: 232, clientY: 136, pointerId: 1 })
    await layer.trigger('pointerup', { clientX: 232, clientY: 136, pointerId: 1 })
    expect(useBrowserMarkingStore().area).toBeUndefined()
    await layer.trigger('pointerdown', { clientX: 230, clientY: 134, pointerId: 1 })
    await layer.trigger('pointermove', { clientX: 330, clientY: 184, pointerId: 1 })
    expect(mounted.wrapper.find('.area-size').text()).toBe('200 × 100')
    await layer.trigger('pointerup', { clientX: 330, clientY: 184, pointerId: 1 })
    expect(useBrowserMarkingStore().area).toEqual({ x: 20, y: 20, width: 200, height: 100 })
    expect(mounted.wrapper.find('[data-area-rect]').attributes('style')).toContain('width: 100px')
  })
})
