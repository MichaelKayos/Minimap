import { xterm } from './terminal-pane.testutil'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import TerminalPane from '@src/renderer/src/components/terminal/TerminalPane.vue'
import { appMenuCommands, appMenuKeys, type AppMenuCommandId } from '@src/shared/app-menu-commands'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { sid } from '@tests/fakes/session-id'
import { mountWithApp } from '@tests/unit/mount'
import { openTerminal } from '@tests/fakes/terminal-id'

// Aus der E2E „Aus dem Terminal mit Kürzeln weiter“ (Job 03), die nur unter Windows lief (testing/64):
// Das Terminal einer Session lässt die Kürzel des Menüs liegen, ohne sie abzufangen; das Menü von
// Electron bekommt sie (`menu-template.test.ts`), claude nicht. Die Kennung `win32` steht im Test,
// nicht im System, auf dem er läuft.

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(() => {
  vi.useRealTimers()
})

const sessionId = sid('a')

async function mountedOnWindows() {
  const { wrapper, api } = mountWithApp(TerminalPane, {
    props: { sessionId, fullscreen: true },
    api: {
      host: { id: 'win32' },
      terminal: { attach: () => Promise.resolve({ ok: true, attached: true }) }
    },
    attach: true
  })
  await useSessionPanesStore().open(sessionId)
  // Unter Windows wartet das Terminal vor dem Anhängen kurz auf ein ruhiges Layout.
  await vi.advanceTimersByTimeAsync(200)
  expect(api.terminal.attach).toHaveBeenCalledOnce()
  const connection = api.terminal.attach.mock.calls[0]![0].connection!
  const terminalId = openTerminal(api, connection)
  api.emitFor('terminal.data', terminalId, { terminalId, connection, phase: 'live', data: 'Bereit.\r\n' })
  await vi.advanceTimersByTimeAsync(1_000)
  return { wrapper, api, terminal: xterm.instances[0]! }
}

interface Press {
  accelerator: string
  init: KeyboardEventInit
  /** Chromium meldet Strg+Alt unter Windows auch als AltGr. */
  altGraph?: boolean
}

const ctrlShift = (letter: string): Press => ({
  accelerator: `Control+Shift+${letter}`,
  init: { key: letter, code: `Key${letter}`, ctrlKey: true, shiftKey: true }
})
const ctrlAlt = (side: 'Left' | 'Right', altGraph = false): Press => ({
  accelerator: `Control+Alt+${side}`,
  init: { key: `Arrow${side}`, code: `Arrow${side}`, ctrlKey: true, altKey: true },
  altGraph
})

function keydown({ init, altGraph = false }: Press): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { ...init, cancelable: true })
  if (altGraph) Object.defineProperty(event, 'getModifierState', { value: (name: string) => name === 'AltGraph' })
  return event
}

/** Die Befehle im Menü unter Windows, denen dieses Kürzel gehört. */
const menuCommandsOf = (accelerator: string): AppMenuCommandId[] =>
  (Object.keys(appMenuCommands) as AppMenuCommandId[]).filter((id) => appMenuKeys('win32', id) === accelerator)

it('jedes Kürzel aus dem Terminal geht ans Menü, claude bekommt keins', async () => {
  const { wrapper, api, terminal } = await mountedOnWindows()
  try {
    const presses: [Press, AppMenuCommandId][] = [
      [ctrlShift('R'), 'go-backToGrid'],
      [ctrlShift('S'), 'go-sessions'],
      [ctrlShift('E'), 'go-explorer'],
      [ctrlShift('D'), 'go-splitRight'],
      [ctrlAlt('Left'), 'go-paneLeft'],
      [ctrlAlt('Right', true), 'go-paneRight'],
      [ctrlShift('W'), 'go-closePane'],
      [ctrlShift('O'), 'open-folder'],
      [ctrlShift('A'), 'go-nextNeedsYou'],
      [{ accelerator: 'F1', init: { key: 'F1', code: 'F1' } }, 'key-overview']
    ]
    for (const [press, command] of presses) {
      expect(menuCommandsOf(press.accelerator), press.accelerator).toEqual([command])
      const event = keydown(press)
      // `false`: xterm.js macht keine Escape-Folge daraus. Ohne `preventDefault` bekommt das Menü die Taste.
      expect(terminal.keyHandler!(event), press.accelerator).toBe(false)
      expect(event.defaultPrevented, press.accelerator).toBe(false)
    }
    await flushPromises()
    expect(api.terminal.write).not.toHaveBeenCalled()
    expect(api.clipboard.readPaste).not.toHaveBeenCalled()
    expect(terminal.pasted).toEqual([])
  } finally {
    wrapper.unmount()
  }
})

it('Strg+O ohne Umschalt bleibt bei claude: xterm.js schickt es selbst', async () => {
  const { wrapper, api, terminal } = await mountedOnWindows()
  try {
    const event = keydown({ accelerator: '', init: { key: 'o', code: 'KeyO', ctrlKey: true } })
    expect(terminal.keyHandler!(event)).toBe(true)
    expect(event.defaultPrevented).toBe(false)
    expect(api.terminal.write).not.toHaveBeenCalled()
  } finally {
    wrapper.unmount()
  }
})
