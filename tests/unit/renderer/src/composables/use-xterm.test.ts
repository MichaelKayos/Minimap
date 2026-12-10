import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import type { HostInfo } from '@src/shared/host'
import { useXterm, type Xterm, type XtermSetup } from '@src/renderer/src/composables/use-xterm'

/** xterm.js zeichnet in happy-dom nicht; die Fakes merken sich, was geschieht. */
const xterm = vi.hoisted(() => ({
  log: [] as string[],
  options: [] as Record<string, unknown>[],
  webgl: [] as { disposed: boolean; loseContext(): void }[],
  fonts: [] as unknown[],
  observers: [] as { observed: Element[]; disconnected: boolean; changed(): void }[]
}))

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    options: Record<string, unknown>
    constructor(options: Record<string, unknown>) {
      this.options = { ...options }
      xterm.options.push(options)
    }
    loadAddon(addon: { name?: string }): void {
      xterm.log.push(`addon ${addon.name ?? '?'}`)
    }
    open(element: Element): void {
      xterm.log.push(`open ${element.className}`)
    }
    dispose(): void {
      xterm.log.push('dispose')
    }
  }
}))
vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    readonly name = 'fit'
    readonly fit = (): void => void xterm.log.push('fit')
  }
}))
vi.mock('@xterm/addon-webgl', () => ({
  WebglAddon: class {
    readonly name = 'webgl'
    disposed = false
    private lost: (() => void) | undefined
    constructor() {
      xterm.webgl.push(this)
    }
    onContextLoss(listener: () => void) {
      this.lost = listener
      return { dispose(): void {} }
    }
    loseContext(): void {
      this.lost?.()
    }
    dispose(): void {
      this.disposed = true
    }
  }
}))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))
vi.mock('@src/renderer/src/composables/use-terminal-font', () => ({
  loadTerminalFont: (font: unknown) => {
    xterm.fonts.push(font)
    return Promise.resolve()
  }
}))

beforeEach(() => {
  xterm.log.length = 0
  xterm.options.length = 0
  xterm.webgl.length = 0
  xterm.fonts.length = 0
  xterm.observers.length = 0
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observed: Element[] = []
      disconnected = false
      readonly callback: () => void
      constructor(callback: () => void) {
        this.callback = callback
        xterm.observers.push(this)
      }
      observe(element: Element): void {
        this.observed.push(element)
      }
      disconnect(): void {
        this.disconnected = true
      }
      changed(): void {
        this.callback()
      }
    }
  )
})

/** Eine Komponente mit `useXterm`; der Host hat eine Größe, damit `fit` rechnet. */
function mounted(host: HostInfo['id'], setup: XtermSetup = {}, sized = true) {
  let result: Xterm | undefined
  const element = ref<HTMLElement>()
  const Host = defineComponent({
    setup() {
      result = useXterm(element, setup)
      return () => h('div', { ref: element, class: 'host' })
    }
  })
  const { wrapper } = mountWithApp(Host, { api: { host: { id: host } } })
  if (sized) {
    Object.defineProperty(element.value!, 'clientWidth', { value: 800 })
    Object.defineProperty(element.value!, 'clientHeight', { value: 600 })
  }
  return { wrapper, xterm: result!, element: element.value! }
}

describe('useXterm (terminal/50)', () => {
  it('baut das Terminal im Aussehen der App, mit den Optionen des Aufrufers', () => {
    const { wrapper } = mounted('darwin', { options: { macOptionClickForcesSelection: true } })
    expect(xterm.options[0]).toMatchObject({ fontFamily: 'Menlo, monospace', macOptionClickForcesSelection: true })
    wrapper.unmount()
  })

  it('hängt sich nach der Schrift an den Host, mit allen Addons davor, und folgt seiner Größe', async () => {
    const resized = vi.fn()
    const {
      wrapper,
      xterm: terminal,
      element
    } = mounted('linux', {
      addons: () => [{ name: 'links', activate() {}, dispose() {} } as never],
      resized
    })
    expect(await terminal.open()).toBe(true)
    expect(xterm.fonts).toEqual([expect.objectContaining({ family: 'Cascadia Mono' })])
    expect(xterm.log).toEqual(['addon fit', 'addon links', 'open host'])
    expect(xterm.observers[0]!.observed).toEqual([element])
    xterm.observers[0]!.changed()
    expect(resized).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('rechnet ohne eigene Angabe bei jeder neuen Größe neu, aber nur mit Platz', async () => {
    const { wrapper, xterm: terminal } = mounted('darwin')
    await terminal.open()
    xterm.observers[0]!.changed()
    expect(xterm.log.filter((entry) => entry === 'fit')).toHaveLength(1)
    wrapper.unmount()

    const unsized = mounted('darwin', {}, false)
    await unsized.xterm.open()
    xterm.log.length = 0
    unsized.xterm.fit()
    expect(xterm.log).toEqual([])
    unsized.wrapper.unmount()
  })

  it('geht die Komponente vor dem Laden der Schrift, öffnet es nicht', async () => {
    const { wrapper, xterm: terminal } = mounted('darwin')
    const opening = terminal.open()
    wrapper.unmount()
    expect(await opening).toBe(false)
    expect(xterm.log).toEqual(['dispose'])
    expect(xterm.observers).toEqual([])
  })

  it('endet mit der Komponente: Größe nicht mehr beobachtet, Terminal abgebaut', async () => {
    const { wrapper, xterm: terminal } = mounted('darwin')
    await terminal.open()
    wrapper.unmount()
    expect(xterm.observers[0]!.disconnected).toBe(true)
    expect(xterm.log.at(-1)).toBe('dispose')
  })

  it('verliert es den WebGL-Kontext, zeichnet es ohne, bis es wieder WebGL verlangt', async () => {
    const { wrapper, xterm: terminal } = mounted('darwin')
    await terminal.open()
    terminal.useWebgl()
    terminal.useWebgl()
    expect(xterm.webgl).toHaveLength(1)
    xterm.webgl[0]!.loseContext()
    expect(xterm.webgl[0]!.disposed).toBe(true)
    terminal.useWebgl()
    expect(xterm.webgl).toHaveLength(2)
    expect(xterm.log.filter((entry) => entry === 'addon webgl')).toHaveLength(2)
    wrapper.unmount()
  })

  it('zeichnet unter Windows ohne WebGL (ADR 0003)', async () => {
    const { wrapper, xterm: terminal } = mounted('win32')
    await terminal.open()
    terminal.useWebgl()
    expect(xterm.webgl).toEqual([])
    wrapper.unmount()
  })
})
