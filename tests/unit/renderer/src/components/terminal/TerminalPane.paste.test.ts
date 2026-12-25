import { xterm } from './terminal-pane.testutil'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TerminalPane from '@src/renderer/src/components/terminal/TerminalPane.vue'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { sid } from '@tests/fakes/session-id'
import { mountWithApp } from '@tests/unit/mount'
import { openTerminal } from '@tests/fakes/terminal-id'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(() => {
  vi.useRealTimers()
})

// Strg+V ohne Text, Bild oder Dateien in der Zwischenablage (T14), aus der E2E 12-f (testing/42).
it('zeigt bei Strg+V ohne Einfügbares „Nichts zum Einfügen“, schickt nichts und blendet es nach 3 s aus', async () => {
  const { wrapper, api } = mountWithApp(TerminalPane, {
    props: { sessionId: sid('a'), fullscreen: true },
    api: {
      host: { id: 'win32' },
      terminal: { attach: () => Promise.resolve({ ok: true, attached: true }) }
    },
    attach: true
  })
  try {
    await useSessionPanesStore().open(sid('a'))
    await flushPromises()
    const terminal = xterm.instances[0]!
    api.clipboard.readPaste.mockResolvedValueOnce({ kind: 'nothing' })
    terminal.keyHandler!(new KeyboardEvent('keydown', { key: 'v', ctrlKey: true }))
    await flushPromises()

    const notice = wrapper.find('[role="status"].paste-notice')
    expect(notice.text()).toBe('Nichts zum Einfügen: In der Zwischenablage liegen weder Text noch Bild noch Dateien.')
    expect(terminal.pasted).toEqual([])
    expect(api.terminal.write).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(3_000)
    expect(wrapper.find('.paste-notice').exists()).toBe(false)
  } finally {
    wrapper.unmount()
  }
})

// Aus den E2E „Strg+V, Umschalt+Enter und Rechtsklick wirken wie in Windows Terminal“ (Job 03) und
// „Kopiertes Bild und kopierte Dateien kommen mit Strg+V bei der Session an“ (Job 05), die nur unter
// Windows liefen (testing/64). Die Kennung `win32` steht im Test, nicht im System, auf dem er läuft.
describe('Einfügen und Rechtsklick unter Windows', () => {
  const sessionId = sid('a')

  /** Das Terminal im Vollbild, attach läuft: Erst dann wirkt der Rechtsklick. */
  async function runningOnWindows() {
    const { wrapper, api } = mountWithApp(TerminalPane, {
      props: { sessionId, fullscreen: true },
      api: {
        host: { id: 'win32' },
        terminal: { attach: () => Promise.resolve({ ok: true, attached: true }) },
        clipboard: { writeText: () => Promise.resolve({ ok: true }) }
      },
      attach: true
    })
    await useSessionPanesStore().open(sessionId)
    // Unter Windows wartet das Terminal vor dem Anhängen kurz auf ein ruhiges Layout.
    await vi.advanceTimersByTimeAsync(200)
    const connection = api.terminal.attach.mock.calls[0]![0].connection!
    const terminalId = openTerminal(api, connection)
    api.emitFor('terminal.data', terminalId, { terminalId, connection, phase: 'live', data: 'Bereit.\r\n' })
    await vi.advanceTimersByTimeAsync(1_000)
    const terminal = xterm.instances[0]!
    const ctrlV = async () => {
      const event = new KeyboardEvent('keydown', { key: 'v', code: 'KeyV', ctrlKey: true, cancelable: true })
      expect(terminal.keyHandler!(event)).toBe(false)
      // Sonst fügte auch Chromium ein.
      expect(event.defaultPrevented).toBe(true)
      await flushPromises()
    }
    const rightClick = (target: Element) => {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
      target.dispatchEvent(event)
      return event
    }
    return { wrapper, api, terminal, ctrlV, rightClick, host: terminal.element!, terminalId, connection }
  }

  it('Strg+V fügt Text ein, Umschalt+Enter schickt eine neue Zeile, ohne abzuschicken', async () => {
    const { wrapper, api, terminal, ctrlV, terminalId, connection } = await runningOnWindows()
    try {
      api.clipboard.readPaste.mockResolvedValueOnce({ kind: 'text', text: 'aus der Ablage' })
      await ctrlV()
      expect(terminal.pasted).toEqual(['aus der Ablage'])
      expect(api.terminal.write).not.toHaveBeenCalled()

      const shiftEnter = new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, cancelable: true })
      expect(terminal.keyHandler!(shiftEnter)).toBe(false)
      expect(shiftEnter.defaultPrevented).toBe(true)
      expect(api.terminal.write).toHaveBeenCalledExactlyOnceWith({ terminalId, connection, data: '\n' })
    } finally {
      wrapper.unmount()
    }
  })

  it('Rechtsklick ohne Markierung fügt einmal ein, mit Markierung kopiert er sie und hebt sie auf', async () => {
    const { wrapper, api, terminal, rightClick, host } = await runningOnWindows()
    try {
      api.clipboard.readPaste.mockResolvedValueOnce({ kind: 'text', text: 'rechts' })
      expect(rightClick(host).defaultPrevented).toBe(true)
      await flushPromises()
      expect(api.clipboard.readPaste).toHaveBeenCalledOnce()
      expect(terminal.pasted).toEqual(['rechts'])

      terminal.selection = 'Farbe'
      expect(rightClick(host).defaultPrevented).toBe(true)
      await flushPromises()
      expect(api.clipboard.writeText).toHaveBeenCalledExactlyOnceWith('Farbe')
      expect(terminal.selection).toBe('')
      expect(api.clipboard.readPaste).toHaveBeenCalledOnce()
      expect(terminal.pasted).toEqual(['rechts'])
      expect(api.terminal.write).not.toHaveBeenCalled()
    } finally {
      wrapper.unmount()
    }
  })

  it('im Mausmodus erreicht die rechte Taste xterm.js nicht, sonst fügte claude noch einmal ein', async () => {
    const { wrapper, terminal, host } = await runningOnWindows()
    try {
      // Steht für die Mausmeldungen von xterm.js, die es auf seinen Flächen im Terminal abgreift.
      const screen = host.appendChild(document.createElement('div'))
      const reported: string[] = []
      for (const type of ['mousedown', 'mouseup', 'mousemove'])
        screen.addEventListener(type, (event) => reported.push(`${type}:${(event as MouseEvent).button}`))
      const press = (type: string, init: MouseEventInit) =>
        screen.dispatchEvent(new MouseEvent(type, { bubbles: true, ...init }))

      press('mousedown', { button: 2, buttons: 2 })
      press('mouseup', { button: 2 })
      expect(reported).toEqual([])
      press('mousedown', { button: 0, buttons: 1 })
      expect(reported).toEqual(['mousedown:0'])

      // Bewegungen ohne Taste gehen an claude, solange nichts markiert ist; mit Markierung nicht.
      press('mousemove', { buttons: 0 })
      expect(reported).toEqual(['mousedown:0', 'mousemove:0'])
      terminal.selection = 'Farbe'
      press('mousemove', { buttons: 0 })
      expect(reported).toEqual(['mousedown:0', 'mousemove:0'])
    } finally {
      wrapper.unmount()
    }
  })

  it('ein kopiertes Bild holt Claude Code mit Alt+V, kopierte Dateien kommen als Pfade an', async () => {
    const { wrapper, api, terminal, ctrlV, terminalId, connection } = await runningOnWindows()
    try {
      api.clipboard.readPaste.mockResolvedValueOnce({ kind: 'image' })
      await ctrlV()
      expect(api.terminal.write).toHaveBeenCalledExactlyOnceWith({ terminalId, connection, data: '\x1bv' })
      expect(terminal.pasted).toEqual([])

      api.clipboard.readPaste.mockResolvedValueOnce({
        kind: 'files',
        paths: ['C:\\Ordner mit Leerzeichen\\a.txt', 'C:\\b.txt']
      })
      await ctrlV()
      expect(terminal.pasted).toEqual(['"C:\\Ordner mit Leerzeichen\\a.txt" C:\\b.txt '])
      expect(api.terminal.write).toHaveBeenCalledOnce()
    } finally {
      wrapper.unmount()
    }
  })
})
