import { xterm } from './terminal-pane.testutil'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import TerminalPane from '@src/renderer/src/components/terminal/TerminalPane.vue'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { sid } from '@tests/fakes/session-id'
import { mountWithApp } from '@tests/unit/mount'
import { openTerminal } from '@tests/fakes/terminal-id'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(() => {
  vi.useRealTimers()
})

const sessionId = sid('a')

async function mounted(fullscreen = true) {
  const { wrapper, api } = mountWithApp(TerminalPane, {
    props: { sessionId, fullscreen },
    api: {
      host: { id: 'linux' },
      terminal: { attach: () => Promise.resolve({ ok: true, attached: true }) }
    },
    attach: true
  })
  const store = useTerminalsStore()
  const sessionPanes = useSessionPanesStore()
  if (fullscreen) await sessionPanes.open(sessionId)
  else store.add(sessionId)
  await flushPromises()
  expect(api.terminal.attach).toHaveBeenCalledOnce()
  const connection = api.terminal.attach.mock.calls[0]![0].connection!
  const terminalId = openTerminal(api, connection)
  const received = (data: string) =>
    api.emitFor('terminal.data', terminalId, { terminalId, connection, phase: 'live', data })
  return { wrapper, api, store, terminal: xterm.instances[0]!, received }
}

it('fügt Vortippen erst beim ersten Bild ein, auch wenn die Zwischenablage später antwortet', async () => {
  const { wrapper, api, store, terminal, received } = await mounted()
  try {
    let paste!: (text: string) => void
    api.clipboard.readText.mockReturnValueOnce(new Promise((resolve) => (paste = resolve)))
    store.typeAhead(new KeyboardEvent('keydown', { key: 'a' }), sessionId)
    store.typeAhead(new KeyboardEvent('keydown', { key: 'v', ctrlKey: true }), sessionId)
    received('Attaching…')
    await vi.advanceTimersByTimeAsync(1_000)
    expect(wrapper.find('.terminal-host.waiting').exists()).toBe(true)
    expect(terminal.pasted).toEqual([])

    terminal.focus.mockClear()
    received('Bereit.\r\n')
    await vi.advanceTimersByTimeAsync(1_000)
    await flushPromises()
    expect(wrapper.find('.terminal-host.waiting').exists()).toBe(false)
    expect(terminal.focus).toHaveBeenCalledOnce()
    expect(terminal.pasted).toEqual(['a'])

    paste(' später')
    await flushPromises()
    expect(terminal.pasted).toEqual(['a', ' später'])
    expect(terminal.focus).toHaveBeenCalledOnce()
    expect(store.builds.get(sessionId)?.typed).toBe('')
    expect(api.terminal.write).not.toHaveBeenCalled()
  } finally {
    wrapper.unmount()
  }
})

function fromTree(path: string): DataTransfer {
  const transfer = new DataTransfer()
  useDragStore().marks.startFileDrag(transfer, `@${path}`, path)
  return transfer
}

function dragOn(type: 'dragover' | 'drop', target: Element, data: DataTransfer): DragEvent {
  const event = new DragEvent(type, { bubbles: true, cancelable: true })
  // happy-dom übernimmt `dataTransfer` nicht aus den Angaben.
  Object.defineProperty(event, 'dataTransfer', { value: data })
  target.dispatchEvent(event)
  return event
}

it('ein aktueller Dateizug im aktiven Feld fügt nur einmal ein und schickt nichts ab', async () => {
  const { wrapper, api, terminal, received } = await mounted()
  try {
    received('Bereit.\r\n')
    await vi.advanceTimersByTimeAsync(1_000)
    const surface = () => wrapper.get('.terminal-surface').element
    const stale = fromTree('docs/alt.md')
    const current = fromTree('docs/notiz.md')
    terminal.focus.mockClear()

    dragOn('drop', surface(), stale)
    expect(terminal.pasted).toEqual([])
    expect(dragOn('drop', surface(), current).defaultPrevented).toBe(true)

    expect(terminal.pasted).toEqual(['@docs/notiz.md '])
    expect(terminal.focus).toHaveBeenCalledOnce()
    expect(api.terminal.write).not.toHaveBeenCalled()
  } finally {
    wrapper.unmount()
  }
})

it('eine Terminalvorschau nimmt auch nach dem ersten Bild keinen Dateizug an', async () => {
  const { wrapper, api, terminal, received } = await mounted(false)
  try {
    received('Bereit.\r\n')
    await vi.advanceTimersByTimeAsync(1_000)
    const surface = wrapper.get('.terminal-surface')
    const transfer = fromTree('docs/notiz.md')
    expect(dragOn('dragover', surface.element, transfer).defaultPrevented).toBe(false)
    expect(dragOn('drop', surface.element, transfer).defaultPrevented).toBe(false)
    expect(terminal.pasted).toEqual([])
    expect(api.terminal.write).not.toHaveBeenCalled()
  } finally {
    wrapper.unmount()
  }
})

const line = '─'.repeat(30)
/** Der Bildschirm mit diesem Text in der Eingabe, die Schreibmarke dahinter. */
function show(terminal: (typeof xterm.instances)[number], input: string) {
  terminal.lines = ['Bereit.', line, `❯ ${input}`, line]
  terminal.cursor = { x: 2 + input.length, y: 2 }
}

it('übergibt einen mehrzeiligen Auftrag nur nach dem ersten Bild mit geschütztem Einfügen und ohne Eingabetaste', async () => {
  const { wrapper, api, terminal, received } = await mounted()
  try {
    useSessionsStore().sessions = [
      { id: sessionId, status: 'free', title: 'Ziel', cwd: '/repo', archived: false, lastActivity: 0 }
    ]
    const menu = useEntryMenuStore()
    const prompt = 'Frage\n\nDokumentkontext'
    const modes = { bracketedPasteMode: false }
    Object.defineProperty(terminal, 'modes', { value: modes })
    show(terminal, '')
    expect(menu.insertPrompt(sessionId, prompt)).toBe(false)
    received('Bereit.\r\n')
    await vi.advanceTimersByTimeAsync(1000)
    await flushPromises()
    expect(menu.insertPrompt(sessionId, prompt)).toBe(false)
    expect(terminal.pasted).toEqual([])
    modes.bracketedPasteMode = true
    expect(menu.insertPrompt(sessionId, prompt)).toBe(true)
    expect(terminal.pasted).toEqual([prompt])
    expect(api.terminal.write).not.toHaveBeenCalled()
    await wrapper.setProps({ fullscreen: false })
    expect(menu.insertPrompt(sessionId, prompt)).toBe(false)
    expect(terminal.pasted).toEqual([prompt])
  } finally {
    wrapper.unmount()
  }
})

/** Ein freies Terminal eines Anbieters mit stehendem Bild, das eingefügte Blöcke annimmt. */
async function freeTerminal(providerId?: string) {
  const mountedPane = await mounted()
  useSessionsStore().sessions = [
    { id: sessionId, providerId, status: 'free', title: 'Ziel', cwd: '/repo', archived: false, lastActivity: 0 }
  ]
  Object.defineProperty(mountedPane.terminal, 'modes', { value: { bracketedPasteMode: true } })
  mountedPane.received('Bereit.\r\n')
  await vi.advanceTimersByTimeAsync(1000)
  await flushPromises()
  return { ...mountedPane, menu: useEntryMenuStore() }
}

it.each([undefined, 'claude', 'claude:2f0c7f0e-6c1e-4b59-9d6f-0d9f5b1f2a11'])(
  'fügt einen Auftrag bei Anbieter %s an der leeren Eingabe ein, ohne Enter',
  async (providerId) => {
    const { wrapper, api, terminal, menu } = await freeTerminal(providerId)
    try {
      show(terminal, '')
      expect(menu.handoffTargets).toEqual([{ id: sessionId, title: 'Ziel' }])
      expect(menu.insertPrompt(sessionId, 'Auftrag')).toBe(true)
      expect(terminal.pasted).toEqual(['Auftrag'])
      expect(api.terminal.write).not.toHaveBeenCalled()
    } finally {
      wrapper.unmount()
    }
  }
)

it('bietet einen Anbieter ohne Muster nicht als Ziel an und fügt dort nichts ein', async () => {
  const { wrapper, terminal, menu } = await freeTerminal('unbekannt')
  try {
    show(terminal, '')
    expect(menu.handoffTargets).toEqual([])
    expect(menu.insertPrompt(sessionId, 'Auftrag')).toBe(false)
    expect(terminal.pasted).toEqual([])
  } finally {
    wrapper.unmount()
  }
})

it('fügt hinter einem Entwurf und an einer Rückfrage nichts ein und nennt den Grund', async () => {
  const { wrapper, terminal, menu } = await freeTerminal('claude')
  try {
    show(terminal, 'halb getippt')
    expect(menu.insertPrompt(sessionId, 'Auftrag')).toBe('notEmpty')
    terminal.lines = ['Allow command?', '❯ 1. Yes', '  2. No']
    terminal.cursor = { x: 0, y: 1 }
    expect(menu.insertPrompt(sessionId, 'Auftrag')).toBe('notEmpty')
    expect(terminal.pasted).toEqual([])
  } finally {
    wrapper.unmount()
  }
})
