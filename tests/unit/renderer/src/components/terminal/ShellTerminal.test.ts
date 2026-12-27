import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi } from '@tests/unit/fake-api'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import ShellTerminal from '@src/renderer/src/components/terminal/ShellTerminal.vue'
import { xterm } from './xterm.testutil'
import { coreOpen, laterApi, opened, output, shellEnd } from './shell-core.testutil'
import type { ShellOpened } from '@src/shared/terminal'
import { tid } from '@tests/fakes/terminal-id'

vi.mock('@xterm/xterm', async () => ({ Terminal: (await import('./xterm.testutil')).FakeTerminal }))
vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    fit = vi.fn()
  }
}))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))
vi.mock('@src/renderer/src/composables/use-terminal-font', () => ({
  loadTerminalFont: () => Promise.resolve()
}))

vi.mock('@xterm/addon-web-links', () => ({ WebLinksAddon: class {} }))

beforeEach(() => {
  xterm.instances.length = 0
})

/** Eine Shell im Vollbild, wie nach „Neues Terminal“ ohne Anordnung. */
function mountShell(fullscreen = true, startIn?: string | { worktree: string }) {
  const later = laterApi()
  const mounted = mountWithApp(ShellTerminal, {
    props: { shellId: '1', fullscreen },
    api: { shell: { open: coreOpen(later.api) } },
    attach: true
  })
  later.holder.api = mounted.api
  useShellsStore().openNew(startIn)
  return mounted
}

describe('ShellTerminal (terminal/42)', () => {
  it('startet die Shell mit seiner Größe, ohne Start-Schritte, und nimmt im aktiven Feld den Fokus', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    expect(api.shell.open).toHaveBeenCalledWith({
      shellId: '1',
      size: { cols: 80, rows: 24 },
      connection: expect.any(String)
    })
    expect(useShellsStore().byId('1')).toMatchObject({ shell: 'pwsh', folder: 'C:\\arbeit\\projekt' })
    expect(xterm.instances[0]!.focused).toBe(true)
    expect(wrapper.find('.start-steps').exists()).toBe(false)
    wrapper.unmount()
  })

  // Ordner und `retained`: `openOptions` in `shell-stream.node.test.ts`.
  it('„Im Terminal öffnen“: schickt den Ordner des Worktrees mit, den der Hauptprozess prüft (worktree-management/22)', async () => {
    const { wrapper, api } = mountShell(true, { worktree: 'C:\\arbeit\\projekt.worktrees\\board-12' })
    await flushPromises()
    expect(api.shell.open).toHaveBeenCalledWith({
      shellId: '1',
      size: { cols: 80, rows: 24 },
      worktree: 'C:\\arbeit\\projekt.worktrees\\board-12',
      connection: expect.any(String)
    })
    wrapper.unmount()
  })

  // Leere Titel und höchstens einer je Bild: `shell-title.node.test.ts`.
  it('übernimmt den Titel aus der Sequenz mit dem nächsten Bild (terminal/47)', async () => {
    const frames: FrameRequestCallback[] = []
    const frame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => frames.push(run))
    const { wrapper } = mountShell()
    await flushPromises()
    const shells = useShellsStore()
    xterm.instances[0]!.setTitle('npm test')
    expect(shells.titleOf('1')).toBe('Terminal · projekt')
    frames.splice(0).forEach((run) => run(0))
    expect(shells.titleOf('1')).toBe('npm test')
    wrapper.unmount()
    frame.mockRestore()
  })

  it('sagt nur kurz „Terminal wird verbunden“, bis die erste Ausgabe kommt', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    expect(wrapper.get('.connecting').text()).toBe('Terminal wird verbunden')
    api.emitFor('terminal.data', tid(2), { terminalId: tid(2), phase: 'live', data: 'fremd' })
    output(api, 'live', 'PS C:\\arbeit\\projekt> ')
    await flushPromises()
    expect(xterm.instances[0]!.written).toEqual(['PS C:\\arbeit\\projekt> '])
    expect(wrapper.find('.connecting').exists()).toBe(false)
    wrapper.unmount()
  })

  it('bestätigt gezeichnete Ausgabe in Stücken, erst nach dem Zeichnen (Flusskontrolle)', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    output(api, 'live', 'y'.repeat(3_000))
    output(api, 'live', 'y'.repeat(3_000))
    await flushPromises()
    expect(api.terminal.ack).not.toHaveBeenCalled()
    xterm.instances[0]!.drawn()
    expect(api.terminal.ack).toHaveBeenCalledExactlyOnceWith({
      terminalId: tid(1),
      chars: 6_000,
      connection: expect.any(String)
    })
    wrapper.unmount()
  })

  it('im verborgenen Fenster bestätigt es beim Empfang; beim Verbergen auch, was xterm noch zeichnet', async () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    try {
      const { wrapper, api } = mountShell()
      await flushPromises()
      output(api, 'live', 'y'.repeat(70_000))
      await flushPromises()
      expect(api.terminal.ack).not.toHaveBeenCalled()
      // Minimiert: xterm zeichnet nur noch gebremst, die Shell soll trotzdem weiterlaufen.
      visibility.mockReturnValue('hidden')
      document.dispatchEvent(new Event('visibilitychange'))
      expect(api.terminal.ack).toHaveBeenLastCalledWith({
        terminalId: tid(1),
        chars: 70_000,
        connection: expect.any(String)
      })
      output(api, 'live', 'y'.repeat(6_000))
      await flushPromises()
      expect(api.terminal.ack).toHaveBeenLastCalledWith({
        terminalId: tid(1),
        chars: 6_000,
        connection: expect.any(String)
      })
      // Was xterm später zeichnet, zählt nicht noch einmal.
      xterm.instances[0]!.drawn()
      expect(api.terminal.ack).toHaveBeenCalledTimes(2)
      wrapper.unmount()
      document.dispatchEvent(new Event('visibilitychange'))
      expect(api.terminal.ack).toHaveBeenCalledTimes(2)
    } finally {
      visibility.mockRestore()
    }
  })

  it('schickt Eingaben und neue Größen an seine Shell', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    xterm.instances[0]!.type('dir\r')
    xterm.instances[0]!.resize(100, 30)
    expect(api.terminal.write).toHaveBeenCalledWith({
      terminalId: tid(1),
      data: 'dir\r',
      connection: expect.any(String)
    })
    expect(api.terminal.resize).toHaveBeenCalledWith({
      terminalId: tid(1),
      size: { cols: 100, rows: 30 },
      connection: expect.any(String)
    })
    wrapper.unmount()
  })

  it('auf der Kachel bekommt es keine Tastatur', async () => {
    const { wrapper } = mountShell(false)
    void useViewStore().navigate({ type: 'grid' })
    await flushPromises()
    expect(xterm.instances[0]!.focused).toBe(false)
    wrapper.unmount()
  })

  it('endet die Shell mit Code 0, geht sie (terminal/43); sonst heißt sie beendet, mit Code; sie meldet sich beim Abbauen ab', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    const shells = useShellsStore()
    shellEnd(api, 2)
    expect(shells.byId('1')).toMatchObject({ state: 'ended', end: { kind: 'code', code: 2 } })
    expect(api.listeners('terminal.data')).toBe(1)
    wrapper.unmount()
    expect(api.listeners('terminal.data')).toBe(0)
    expect(xterm.instances[0]!.disposed).toBe(true)
  })

  it('endet die Shell mit Code 0, gehen Kachel und Feld (terminal/43, Entscheidung 10)', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    const view = useViewStore()
    expect(view.panes).toHaveLength(1)
    shellEnd(api, 0)
    expect(useShellsStore().byId('1')).toBeUndefined()
    expect(view.panes).toEqual([])
    wrapper.unmount()
  })

  it('scheitert das Öffnen, heißt sie „Start gescheitert“ (terminal/43)', async () => {
    const { wrapper } = mountWithApp(ShellTerminal, {
      props: { shellId: '1', fullscreen: true },
      api: { shell: { open: () => Promise.resolve({ ok: false, reason: 'no-folder' }) } },
      attach: true
    })
    useShellsStore().openNew()
    await flushPromises()
    expect(useShellsStore().byId('1')).toMatchObject({ state: 'ended', end: { kind: 'start-failed' } })
    wrapper.unmount()
  })

  describe('nach dem Neuladen des Fensters (terminal/48)', () => {
    /** Eine Shell, die das Neuladen überstand; `open` schickt vor der Antwort ihren Puffer, wie der Hauptprozess. */
    async function mountKept(replay: string, wait?: Promise<void>, result: ShellOpened = opened) {
      const pinia = createPinia()
      setActivePinia(pinia)
      const api = useFakeApi(
        createFakeApi({
          shell: {
            kept: () =>
              Promise.resolve([
                { shellId: '1', terminalId: tid(1), shell: 'pwsh', folder: 'C:\\arbeit\\projekt', ended: false }
              ]),
            open: coreOpen(() => api, result, replay, wait)
          }
        })
      )
      await useShellsStore().restore()
      void useViewOpenStore().open({ kind: 'shell', shell: '1' })
      const mounted = mountWithApp(ShellTerminal, {
        props: { shellId: '1', fullscreen: true },
        api,
        pinia,
        attach: true
      })
      await flushPromises()
      return mounted
    }

    it('fragt nur nach der gehaltenen Shell; fehlt sie, zeigt die Kachel den Verbindungsverlust', async () => {
      const { wrapper, api } = await mountKept('', undefined, { ok: false, reason: 'cancelled' })
      expect(api.shell.open).toHaveBeenCalledExactlyOnceWith({
        shellId: '1',
        size: { cols: 80, rows: 24 },
        connection: expect.any(String),
        retained: true
      })
      expect(useShellsStore().byId('1')).toMatchObject({ state: 'ended', end: { kind: 'lost' } })
      wrapper.unmount()
    })

    // Wann Antworten an die Shell gehen (neu eingehängt, leerer oder ausstehender Puffer, markierte
    // Wiedergabe): `shell-stream.node.test.ts`.
    it('was xterm.js auf Anfragen im Puffer antwortet, geht nicht an die Shell; nach dem Puffer wieder alles', async () => {
      const { wrapper, api } = await mountKept('PS C:\\arbeit> \x1b[c\x1b]11;?\x07')
      const terminal = xterm.instances[0]!
      expect(terminal.written).toEqual(['PS C:\\arbeit> \x1b[c\x1b]11;?\x07'])
      terminal.type('\x1b[?1;2c')
      expect(api.terminal.write).not.toHaveBeenCalled()
      terminal.drawn()
      terminal.type('dir\r')
      expect(api.terminal.write).toHaveBeenCalledExactlyOnceWith({
        terminalId: tid(1),
        data: 'dir\r',
        connection: expect.any(String)
      })
      wrapper.unmount()
    })

    it('nach einem ausdrücklich leeren Puffer antwortet es sofort', async () => {
      const { wrapper, api } = await mountKept('')
      xterm.instances[0]!.type('dir\r')
      expect(api.terminal.write).toHaveBeenCalledExactlyOnceWith({
        terminalId: tid(1),
        data: 'dir\r',
        connection: expect.any(String)
      })
      wrapper.unmount()
    })

    it('bestätigt eine gezeichnete Wiedergabe nach dem Abbau nicht mehr', async () => {
      const { wrapper, api } = await mountKept('x'.repeat(6000))
      const terminal = xterm.instances[0]!
      wrapper.unmount()
      terminal.drawn()
      expect(api.terminal.ack).not.toHaveBeenCalled()
    })

    it('Ausgabe und Ende einer alten Verbindung erreichen das neue Terminal nicht', async () => {
      const { wrapper, api } = mountShell()
      await flushPromises()
      const late = '11c32579-2b7c-42d7-9e97-181c3100ec84'
      output(api, 'replay', 'alt', late)
      shellEnd(api, 0, late)
      expect(xterm.instances[0]!.written).toEqual([])
      expect(useShellsStore().byId('1')?.state).toBe('open')
      wrapper.unmount()
    })
  })

  // Welche Taste was tut: `terminal-keys.node.test.ts`; was die Aktion tut: `terminal-actions.node.test.ts`.
  describe('Tasten unter Windows und Linux wie im Terminal einer Session', () => {
    async function mountOnWindows() {
      const later = laterApi()
      const mounted = mountWithApp(ShellTerminal, {
        props: { shellId: '1', fullscreen: true },
        api: {
          host: { id: 'win32' },
          shell: { open: coreOpen(later.api) },
          clipboard: {
            readPaste: () => Promise.resolve({ kind: 'text', text: 'kopiert' }),
            writeText: () => Promise.resolve({ ok: true })
          }
        },
        attach: true
      })
      later.holder.api = mounted.api
      useShellsStore().openNew()
      await flushPromises()
      return { ...mounted, terminal: xterm.instances[0]! }
    }
    const key = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init)

    it('Strg+V fügt den Text der Zwischenablage ein, Strg+C mit Markierung kopiert', async () => {
      const { wrapper, api, terminal } = await mountOnWindows()
      const paste = key({ key: 'v', code: 'KeyV', ctrlKey: true, cancelable: true })
      expect(terminal.keyHandler!(paste)).toBe(false)
      expect(paste.defaultPrevented).toBe(true)
      await flushPromises()
      expect(terminal.pasted).toEqual(['kopiert'])
      terminal.selection = 'markiert'
      expect(terminal.keyHandler!(key({ key: 'c', code: 'KeyC', ctrlKey: true }))).toBe(false)
      expect(api.clipboard.writeText).toHaveBeenCalledWith('markiert')
      expect(terminal.selection).toBe('')
      wrapper.unmount()
    })

    // Wann ein Fokuswunsch gilt: `intentTracker` in `terminal-focus.node.test.ts`.
    it('verwirft altes Einfügen nach einem Feldwechsel, auch bei Rückkehr', async () => {
      const { wrapper, api, terminal } = await mountOnWindows()
      let paste!: (value: { kind: 'text'; text: string }) => void
      api.clipboard.readPaste.mockReturnValueOnce(new Promise((resolve) => (paste = resolve)))
      terminal.keyHandler!(key({ key: 'v', code: 'KeyV', ctrlKey: true }))

      const shells = useShellsStore()
      shells.openNew()
      await shells.show('1')
      paste({ kind: 'text', text: 'verspätet' })
      await flushPromises()

      expect(terminal.pasted).toEqual([])
      wrapper.unmount()
    })

    it('Rechtsklick fügt ein, mit Markierung kopiert er', async () => {
      const { wrapper, api, terminal } = await mountOnWindows()
      terminal.element!.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))
      await flushPromises()
      expect(terminal.pasted).toEqual(['kopiert'])
      terminal.selection = 'zeile'
      terminal.element!.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))
      expect(api.clipboard.writeText).toHaveBeenCalledWith('zeile')
      wrapper.unmount()
    })

    it('fügt nach Rechtsklick auch dann ein, wenn das gewählte Terminal inzwischen den Fokus erhält', async () => {
      const { wrapper, api, terminal } = await mountOnWindows()
      let paste!: (value: { kind: 'text'; text: string }) => void
      api.clipboard.readPaste.mockReturnValueOnce(new Promise((resolve) => (paste = resolve)))
      const host = terminal.element!
      host.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))
      host.tabIndex = -1
      host.focus()
      paste({ kind: 'text', text: 'gewünscht' })
      await flushPromises()

      expect(terminal.pasted).toEqual(['gewünscht'])
      wrapper.unmount()
    })
  })
})
