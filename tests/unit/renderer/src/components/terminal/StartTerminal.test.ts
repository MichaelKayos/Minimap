import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { PtyExit } from '@src/shared/terminal'
import StartTerminal from '@src/renderer/src/components/terminal/StartTerminal.vue'
import { openedConnection, openTerminal, tid } from '@tests/fakes/terminal-id'
import type { FakeApi } from '@tests/unit/fake-api'

/** Wie der Kern: Das Start-Terminal der Verbindung, mit der das Fenster sich anmeldete, ist offen (terminal/77). */
const opened = (api: FakeApi) => {
  const connection = openedConnection(api)
  return { connection, terminalId: openTerminal(api, connection, 5, 'start') }
}

/** xterm.js zeichnet in happy-dom nicht; das Fake merkt sich, was geschieht. */
const xterm = vi.hoisted(() => ({
  loadFont: vi.fn<() => Promise<void>>(),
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
    write(data: string, done?: () => void): void {
      this.written.push(data)
      done?.()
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
vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    fit(): void {}
  }
}))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))
vi.mock('@src/renderer/src/composables/use-terminal-font', () => ({
  loadTerminalFont: xterm.loadFont
}))

beforeEach(() => {
  xterm.instances.length = 0
  xterm.loadFont.mockReset().mockResolvedValue(undefined)
})

describe('StartTerminal', () => {
  it('öffnet das Terminal, nimmt den Fokus und meldet seine Größe', async () => {
    const { wrapper } = mountWithApp(StartTerminal, { props: { requestId: 7 }, attach: true })
    await flushPromises()
    const terminal = xterm.instances[0]!
    expect(terminal.opened).toBe(true)
    expect(terminal.focused).toBe(true)
    expect(wrapper.emitted('ready')).toEqual([[{ size: { cols: 80, rows: 24 }, connection: expect.any(String) }]])
    expect(wrapper.find('.start-terminal .host').exists()).toBe(true)
    wrapper.unmount()
  })

  it('meldet seine Größe auch dann, wenn nach langem Laden ein anderer Knopf den Fokus hat', async () => {
    let loaded!: () => void
    xterm.loadFont.mockReturnValueOnce(new Promise((resolve) => (loaded = resolve)))
    const { wrapper } = mountWithApp(StartTerminal, { props: { requestId: 7 }, attach: true })
    const button = document.createElement('button')
    document.body.append(button)
    button.focus()
    loaded()
    await flushPromises()

    expect(wrapper.emitted('ready')).toEqual([[{ size: { cols: 80, rows: 24 }, connection: expect.any(String) }]])
    expect(xterm.instances[0]!.focused).toBe(false)
    button.remove()
    wrapper.unmount()
  })

  it('zeigt nur die Ausgabe seines eigenen Terminals, erst nachdem der Kern es meldet', async () => {
    const { wrapper, api } = mountWithApp(StartTerminal, { props: { requestId: 7 }, attach: true })
    await flushPromises()
    api.emitFor('terminal.data', tid(5), { terminalId: tid(5), phase: 'live', data: 'zu früh' })
    const { connection, terminalId } = opened(api)
    expect(wrapper.emitted('ready')?.[0]?.[0]).toMatchObject({ connection })
    api.emitFor('terminal.data', tid(6), { terminalId: tid(6), phase: 'live', data: 'fremd' })
    api.emitFor('terminal.data', terminalId, { terminalId, connection, phase: 'live', data: 'Trust this folder?' })
    expect(xterm.instances[0]!.written).toEqual(['Trust this folder?'])
    wrapper.unmount()
  })

  // terminal/78: Die Quittung gilt für jede Art; sonst hielte der Hauptprozess den Start nach `highChars` an.
  it('bestätigt gezeichnete Ausgabe (Flusskontrolle)', async () => {
    const { wrapper, api } = mountWithApp(StartTerminal, { props: { requestId: 7 }, attach: true })
    await flushPromises()
    const { connection, terminalId } = opened(api)
    for (const data of ['x'.repeat(3_000), 'y'.repeat(3_000)])
      api.emitFor('terminal.data', terminalId, { terminalId, connection, phase: 'live', data })
    expect(api.terminal.ack).toHaveBeenCalledExactlyOnceWith({ terminalId, chars: 6_000, connection })
    wrapper.unmount()
  })

  it('schickt Eingaben und neue Größen mit seinem Aufruf', async () => {
    const { wrapper, api } = mountWithApp(StartTerminal, { props: { requestId: 7 }, attach: true })
    await flushPromises()
    const { connection, terminalId } = opened(api)
    xterm.instances[0]!.type('1\r')
    xterm.instances[0]!.resize(100, 30)
    expect(api.terminal.write).toHaveBeenCalledWith({ terminalId, connection, data: '1\r' })
    expect(api.terminal.resize).toHaveBeenCalledWith({ terminalId, connection, size: { cols: 100, rows: 30 } })
    wrapper.unmount()
  })

  it('verschwindet es, schließt es den Aufruf und meldet sich ab', async () => {
    const { wrapper, api } = mountWithApp(StartTerminal, { props: { requestId: 7 }, attach: true })
    await flushPromises()
    opened(api)
    expect(api.listeners('terminal.data')).toBe(1)
    wrapper.unmount()
    expect(api.newSession.closeTerminal).toHaveBeenCalledWith({ requestId: 7 })
    expect(api.listeners('terminal.opened')).toBe(0)
    expect(api.listeners('terminal.data')).toBe(0)
    expect(xterm.instances[0]!.disposed).toBe(true)
  })

  const exited = { kind: 'exited', code: 0, beforeOutput: false, killed: false } as const
  it.each([
    ['de', { kind: 'open-failed', error: 'Error: EINVAL' }, 'Öffnen nicht möglich: Error: EINVAL\r\n'],
    ['de', { kind: 'start-timeout' }, 'Zeitlimit beim Verbinden des Terminals überschritten.\r\n'],
    ['de', { kind: 'host-lost' }, '\r\nDie Terminalverbindung ist abgebrochen.\r\n'],
    ['de', { ...exited, code: 1, beforeOutput: true }, 'Das Terminal konnte nicht gestartet werden (Code 1).\r\n'],
    ['en', { kind: 'open-failed', error: 'Error: EINVAL' }, 'Could not open: Error: EINVAL\r\n'],
    ['en', { kind: 'start-timeout' }, 'Connecting the terminal took too long.\r\n'],
    ['en', { kind: 'host-lost' }, '\r\nThe terminal connection was lost.\r\n'],
    ['en', { ...exited, code: 1, beforeOutput: true }, 'The terminal could not be started (code 1).\r\n']
  ] as const)(
    'schreibt zum Ende den Hinweis in der Sprache der App (%s: %o)',
    async (language, exit: PtyExit, text) => {
      const { wrapper, api } = mountWithApp(StartTerminal, { props: { requestId: 7 }, attach: true, language })
      await flushPromises()
      const { connection, terminalId } = opened(api)
      api.emitFor('terminal.exit', tid(6), { terminalId: tid(6), kind: 'start', exit })
      expect(xterm.instances[0]!.written).toEqual([])
      api.emitFor('terminal.exit', terminalId, { terminalId, kind: 'start', connection, exit })
      expect(xterm.instances[0]!.written).toEqual([text])
      wrapper.unmount()
    }
  )

  it('schreibt bei einem gewöhnlichen Ende nichts', async () => {
    const { wrapper, api } = mountWithApp(StartTerminal, { props: { requestId: 7 }, attach: true })
    await flushPromises()
    const { connection, terminalId } = opened(api)
    api.emitFor('terminal.exit', terminalId, { terminalId, kind: 'start', connection, exit: exited })
    expect(xterm.instances[0]!.written).toEqual([])
    wrapper.unmount()
  })
})
