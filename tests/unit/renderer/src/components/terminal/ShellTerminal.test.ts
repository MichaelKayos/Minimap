import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../mount'
import { useShellsStore } from '../../../../../../src/renderer/src/stores/shells'
import { useViewStore } from '../../../../../../src/renderer/src/stores/view'
import ShellTerminal from '../../../../../../src/renderer/src/components/terminal/ShellTerminal.vue'

/** xterm.js zeichnet in happy-dom nicht; das Fake merkt sich, was geschieht. */
const xterm = vi.hoisted(() => ({
  instances: [] as {
    written: string[]
    opened: boolean
    disposed: boolean
    focused: boolean
    type(data: string): void
    resize(cols: number, rows: number): void
  }[]
}))

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80
    rows = 24
    options: { cursorBlink?: boolean } = {}
    written: string[] = []
    opened = false
    disposed = false
    focused = false
    private onDataListener: ((data: string) => void) | undefined
    private onResizeListener: ((size: { cols: number; rows: number }) => void) | undefined
    constructor() {
      xterm.instances.push(this)
    }
    loadAddon(): void {}
    open(): void {
      this.opened = true
    }
    write(data: string): void {
      this.written.push(data)
    }
    focus(): void {
      this.focused = true
    }
    blur(): void {
      this.focused = false
    }
    attachCustomKeyEventHandler(): void {}
    hasSelection(): boolean {
      return false
    }
    dispose(): void {
      this.disposed = true
    }
    onData(listener: (data: string) => void) {
      this.onDataListener = listener
      return { dispose: () => (this.onDataListener = undefined) }
    }
    onResize(listener: (size: { cols: number; rows: number }) => void) {
      this.onResizeListener = listener
      return { dispose: () => (this.onResizeListener = undefined) }
    }
    type(data: string): void {
      this.onDataListener?.(data)
    }
    resize(cols: number, rows: number): void {
      this.onResizeListener?.({ cols, rows })
    }
  }
}))
vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    fit(): void {}
  }
}))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))
vi.mock('../../../../../../src/renderer/src/composables/use-terminal-font', () => ({
  loadTerminalFont: () => Promise.resolve()
}))

vi.mock('@xterm/addon-web-links', () => ({ WebLinksAddon: class {} }))
vi.mock('@xterm/addon-webgl', () => ({
  WebglAddon: class {
    onContextLoss(): void {}
    dispose(): void {}
  }
}))

beforeEach(() => {
  xterm.instances.length = 0
})

const opened = { ok: true, shell: 'pwsh', folder: 'C:\\arbeit\\projekt' } as const

/** Eine Shell im Vollbild, wie nach „Neues Terminal“ ohne Anordnung. */
function mountShell(fullscreen = true) {
  const mounted = mountWithApp(ShellTerminal, {
    props: { shellId: '1', fullscreen },
    api: { shell: { open: () => Promise.resolve(opened) } },
    attach: true
  })
  useShellsStore().openNew()
  return mounted
}

describe('ShellTerminal (terminal/42)', () => {
  it('startet die Shell mit seiner Größe, ohne Start-Schritte, und nimmt im aktiven Feld den Fokus', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    expect(api.shell.open).toHaveBeenCalledWith({ shellId: '1', size: { cols: 80, rows: 24 } })
    expect(useShellsStore().byId('1')).toMatchObject({ shell: 'pwsh', folder: 'C:\\arbeit\\projekt' })
    expect(xterm.instances[0]!.focused).toBe(true)
    expect(wrapper.find('.start-steps').exists()).toBe(false)
    wrapper.unmount()
  })

  it('sagt nur kurz „Terminal wird verbunden“, bis die erste Ausgabe kommt', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    expect(wrapper.get('.connecting').text()).toBe('Terminal wird verbunden')
    api.emitFor('shell.data', '2', { shellId: '2', data: 'fremd' })
    api.emitFor('shell.data', '1', { shellId: '1', data: 'PS C:\\arbeit\\projekt> ' })
    await flushPromises()
    expect(xterm.instances[0]!.written).toEqual(['PS C:\\arbeit\\projekt> '])
    expect(wrapper.find('.connecting').exists()).toBe(false)
    wrapper.unmount()
  })

  it('schickt Eingaben und neue Größen an seine Shell', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    xterm.instances[0]!.type('dir\r')
    xterm.instances[0]!.resize(100, 30)
    expect(api.shell.write).toHaveBeenCalledWith({ shellId: '1', data: 'dir\r' })
    expect(api.shell.resize).toHaveBeenCalledWith({ shellId: '1', size: { cols: 100, rows: 30 } })
    wrapper.unmount()
  })

  it('auf der Kachel bekommt es keine Tastatur', async () => {
    const { wrapper } = mountShell(false)
    useViewStore().park()
    await flushPromises()
    expect(xterm.instances[0]!.focused).toBe(false)
    wrapper.unmount()
  })

  it('endet die Shell, heißt sie beendet und meldet sich beim Abbauen ab', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    api.emitFor('shell.exit', '1', {
      shellId: '1',
      exit: { kind: 'exited', code: 0, beforeOutput: false, killed: false }
    })
    expect(useShellsStore().byId('1')?.state).toBe('ended')
    expect(api.listeners('shell.data')).toBe(1)
    wrapper.unmount()
    expect(api.listeners('shell.data')).toBe(0)
    expect(xterm.instances[0]!.disposed).toBe(true)
  })
})
