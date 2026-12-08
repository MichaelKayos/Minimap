import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../mount'
import StartTerminal from '../../../../../src/renderer/src/components/StartTerminal.vue'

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
vi.mock('@xterm/addon-fit', () => ({ FitAddon: class { fit(): void {} } }))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))
vi.mock('../../../../../src/renderer/src/terminal-font', () => ({ loadTerminalFont: () => Promise.resolve() }))

beforeEach(() => {
  xterm.instances.length = 0
})

describe('StartTerminal', () => {
  it('öffnet das Terminal, nimmt den Fokus und meldet seine Größe', async () => {
    const { wrapper } = mountWithApp(StartTerminal, { props: { requestId: 7 }, attach: true })
    await flushPromises()
    const terminal = xterm.instances[0]!
    expect(terminal.opened).toBe(true)
    expect(terminal.focused).toBe(true)
    expect(wrapper.emitted('ready')).toEqual([[{ cols: 80, rows: 24 }]])
    expect(wrapper.find('.start-terminal .host').exists()).toBe(true)
    wrapper.unmount()
  })

  it('zeigt nur die Ausgabe seines eigenen Aufrufs', async () => {
    const { wrapper, api } = mountWithApp(StartTerminal, { props: { requestId: 7 }, attach: true })
    await flushPromises()
    api.emit('newSession.terminalData', { requestId: 8, data: 'fremd' })
    api.emit('newSession.terminalData', { requestId: 7, data: 'Trust this folder?' })
    expect(xterm.instances[0]!.written).toEqual(['Trust this folder?'])
    wrapper.unmount()
  })

  it('schickt Eingaben und neue Größen mit seinem Aufruf', async () => {
    const { wrapper, api } = mountWithApp(StartTerminal, { props: { requestId: 7 }, attach: true })
    await flushPromises()
    xterm.instances[0]!.type('1\r')
    xterm.instances[0]!.resize(100, 30)
    expect(api.newSession.writeTerminal).toHaveBeenCalledWith({ requestId: 7, data: '1\r' })
    expect(api.newSession.resizeTerminal).toHaveBeenCalledWith({ requestId: 7, size: { cols: 100, rows: 30 } })
    wrapper.unmount()
  })

  it('verschwindet es, schließt es den Aufruf und meldet sich ab', async () => {
    const { wrapper, api } = mountWithApp(StartTerminal, { props: { requestId: 7 }, attach: true })
    await flushPromises()
    expect(api.listeners('newSession.terminalData')).toBe(1)
    wrapper.unmount()
    expect(api.newSession.closeTerminal).toHaveBeenCalledWith({ requestId: 7 })
    expect(api.listeners('newSession.terminalData')).toBe(0)
    expect(xterm.instances[0]!.disposed).toBe(true)
  })
})
