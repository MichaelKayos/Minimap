import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi } from '@tests/unit/fake-api'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import ShellTerminal from '@src/renderer/src/components/terminal/ShellTerminal.vue'
import { xterm } from './xterm.testutil'
import type { ShellOpened } from '@src/shared/terminal'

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
function mountShell(fullscreen = true, startIn?: string | { worktree: string }) {
  const mounted = mountWithApp(ShellTerminal, {
    props: { shellId: '1', fullscreen },
    api: { shell: { open: () => Promise.resolve(opened) } },
    attach: true
  })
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

  it('„Terminal hier öffnen“: schickt den Ordner mit, den der Hauptprozess prüft (terminal/46)', async () => {
    const { wrapper, api } = mountShell(true, 'src/main')
    await flushPromises()
    expect(api.shell.open).toHaveBeenCalledWith({
      shellId: '1',
      size: { cols: 80, rows: 24 },
      folder: 'src/main',
      connection: expect.any(String)
    })
    wrapper.unmount()
  })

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

  it('übernimmt den Titel aus der Sequenz höchstens einmal je Bild; der Pfad einer .exe gilt als leer (terminal/47)', async () => {
    const frames: FrameRequestCallback[] = []
    const frame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => frames.push(run))
    const { wrapper } = mountShell()
    await flushPromises()
    const shells = useShellsStore()
    xterm.instances[0]!.setTitle('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe')
    frames.splice(0).forEach((run) => run(0))
    expect(shells.titleOf('1')).toBe('Terminal · projekt')
    xterm.instances[0]!.setTitle('npm run dev')
    xterm.instances[0]!.setTitle('npm test')
    expect(frames).toHaveLength(1)
    expect(shells.titleOf('1')).toBe('Terminal · projekt')
    frames.splice(0).forEach((run) => run(0))
    expect(shells.titleOf('1')).toBe('npm test')
    xterm.instances[0]!.setTitle('')
    frames.splice(0).forEach((run) => run(0))
    expect(shells.titleOf('1')).toBe('Terminal · projekt')
    wrapper.unmount()
    frame.mockRestore()
  })

  it('sagt nur kurz „Terminal wird verbunden“, bis die erste Ausgabe kommt', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    expect(wrapper.get('.connecting').text()).toBe('Terminal wird verbunden')
    api.emitFor('shell.data', '2', { shellId: '2', phase: 'live', data: 'fremd' })
    api.emitFor('shell.data', '1', { shellId: '1', phase: 'live', data: 'PS C:\\arbeit\\projekt> ' })
    await flushPromises()
    expect(xterm.instances[0]!.written).toEqual(['PS C:\\arbeit\\projekt> '])
    expect(wrapper.find('.connecting').exists()).toBe(false)
    wrapper.unmount()
  })

  it('bestätigt gezeichnete Ausgabe in Stücken, erst nach dem Zeichnen (Flusskontrolle)', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    api.emitFor('shell.data', '1', { shellId: '1', phase: 'live', data: 'y'.repeat(3_000) })
    api.emitFor('shell.data', '1', { shellId: '1', phase: 'live', data: 'y'.repeat(3_000) })
    await flushPromises()
    expect(api.shell.ack).not.toHaveBeenCalled()
    xterm.instances[0]!.drawn()
    expect(api.shell.ack).toHaveBeenCalledExactlyOnceWith({
      shellId: '1',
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
      api.emitFor('shell.data', '1', { shellId: '1', phase: 'live', data: 'y'.repeat(70_000) })
      await flushPromises()
      expect(api.shell.ack).not.toHaveBeenCalled()
      // Minimiert: xterm zeichnet nur noch gebremst, die Shell soll trotzdem weiterlaufen.
      visibility.mockReturnValue('hidden')
      document.dispatchEvent(new Event('visibilitychange'))
      expect(api.shell.ack).toHaveBeenLastCalledWith({ shellId: '1', chars: 70_000, connection: expect.any(String) })
      api.emitFor('shell.data', '1', { shellId: '1', phase: 'live', data: 'y'.repeat(6_000) })
      await flushPromises()
      expect(api.shell.ack).toHaveBeenLastCalledWith({ shellId: '1', chars: 6_000, connection: expect.any(String) })
      // Was xterm später zeichnet, zählt nicht noch einmal.
      xterm.instances[0]!.drawn()
      expect(api.shell.ack).toHaveBeenCalledTimes(2)
      wrapper.unmount()
      document.dispatchEvent(new Event('visibilitychange'))
      expect(api.shell.ack).toHaveBeenCalledTimes(2)
    } finally {
      visibility.mockRestore()
    }
  })

  it('schickt Eingaben und neue Größen an seine Shell', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    xterm.instances[0]!.type('dir\r')
    xterm.instances[0]!.resize(100, 30)
    expect(api.shell.write).toHaveBeenCalledWith({ shellId: '1', data: 'dir\r', connection: expect.any(String) })
    expect(api.shell.resize).toHaveBeenCalledWith({
      shellId: '1',
      size: { cols: 100, rows: 30 },
      connection: expect.any(String)
    })
    wrapper.unmount()
  })

  it('auf der Kachel bekommt es keine Tastatur', async () => {
    const { wrapper } = mountShell(false)
    void useViewStore().park()
    await flushPromises()
    expect(xterm.instances[0]!.focused).toBe(false)
    wrapper.unmount()
  })

  it('endet die Shell mit Code 0, geht sie (terminal/43); sonst heißt sie beendet, mit Code; sie meldet sich beim Abbauen ab', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    const shells = useShellsStore()
    api.emitFor('shell.exit', '1', {
      shellId: '1',
      exit: { kind: 'exited', code: 2, beforeOutput: false, killed: false }
    })
    expect(shells.byId('1')).toMatchObject({ state: 'ended', end: { kind: 'code', code: 2 } })
    expect(api.listeners('shell.data')).toBe(1)
    wrapper.unmount()
    expect(api.listeners('shell.data')).toBe(0)
    expect(xterm.instances[0]!.disposed).toBe(true)
  })

  it('endet die Shell mit Code 0, gehen Kachel und Feld (terminal/43, Entscheidung 10)', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    const view = useViewStore()
    expect(view.panes).toHaveLength(1)
    api.emitFor('shell.exit', '1', {
      shellId: '1',
      exit: { kind: 'exited', code: 0, beforeOutput: false, killed: false }
    })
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
            kept: () => Promise.resolve([{ shellId: '1', shell: 'pwsh', folder: 'C:\\arbeit\\projekt', ended: false }]),
            open: async () => {
              await wait
              if (result.ok) api.emitFor('shell.data', '1', { shellId: '1', phase: 'replay', data: replay })
              return result
            }
          }
        })
      )
      await useShellsStore().restore()
      void useViewStore().open({ kind: 'shell', shell: '1' })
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

    it('was xterm.js auf Anfragen im Puffer antwortet, geht nicht an die Shell; nach dem Puffer wieder alles', async () => {
      const { wrapper, api } = await mountKept('PS C:\\arbeit> \x1b[c\x1b]11;?\x07')
      const terminal = xterm.instances[0]!
      expect(terminal.written).toEqual(['PS C:\\arbeit> \x1b[c\x1b]11;?\x07'])
      terminal.type('\x1b[?1;2c')
      expect(api.shell.write).not.toHaveBeenCalled()
      terminal.drawn()
      terminal.type('dir\r')
      expect(api.shell.write).toHaveBeenCalledExactlyOnceWith({
        shellId: '1',
        data: 'dir\r',
        connection: expect.any(String)
      })
      wrapper.unmount()
    })

    it('ebenso, wenn eine Shell dieser Seite ein neues Terminal bekommt (neu eingehängt)', async () => {
      const first = mountShell()
      await flushPromises()
      first.api.emitFor('shell.data', '1', { shellId: '1', phase: 'live', data: 'PS> ' })
      first.wrapper.unmount()
      first.api.shell.open.mockImplementation(() => {
        first.api.emitFor('shell.data', '1', { shellId: '1', phase: 'replay', data: 'PS> \x1b[6n' })
        return Promise.resolve(opened)
      })
      const again = mountWithApp(ShellTerminal, {
        props: { shellId: '1', fullscreen: true },
        api: first.api,
        pinia: first.pinia,
        attach: true
      })
      await flushPromises()
      const terminal = xterm.instances[1]!
      terminal.type('\x1b[1;1R')
      expect(first.api.shell.write).not.toHaveBeenCalled()
      terminal.drawn()
      terminal.type('dir\r')
      expect(first.api.shell.write).toHaveBeenCalledExactlyOnceWith({
        shellId: '1',
        data: 'dir\r',
        connection: expect.any(String)
      })
      again.wrapper.unmount()
    })

    it('nach einem ausdrücklich leeren Puffer antwortet es sofort', async () => {
      const { wrapper, api } = await mountKept('')
      xterm.instances[0]!.type('dir\r')
      expect(api.shell.write).toHaveBeenCalledExactlyOnceWith({
        shellId: '1',
        data: 'dir\r',
        connection: expect.any(String)
      })
      wrapper.unmount()
    })

    it('eine wiederhergestellte Shell sendet vor einem noch ausstehenden Puffer nichts', async () => {
      let release!: () => void
      const wait = new Promise<void>((resolve) => (release = resolve))
      const { wrapper, api } = await mountKept('', wait)
      const terminal = xterm.instances[0]!
      terminal.type('zu früh')
      expect(api.shell.write).not.toHaveBeenCalled()
      release()
      await flushPromises()
      terminal.type('jetzt')
      expect(api.shell.write).toHaveBeenCalledExactlyOnceWith({
        shellId: '1',
        data: 'jetzt',
        connection: expect.any(String)
      })
      wrapper.unmount()
    })

    it('unterdrückt Antworten auf die markierte Wiedergabe bis zu ihrem Rückruf', async () => {
      const { wrapper, api } = mountShell()
      await flushPromises()
      const terminal = xterm.instances[0]!
      api.emitFor('shell.data', '1', { shellId: '1', phase: 'replay', data: '\x1b[6n' })
      api.emitFor('shell.data', '1', { shellId: '1', phase: 'live', data: '\x1b[c' })
      terminal.type('\x1b[1;1R')
      expect(api.shell.write).not.toHaveBeenCalled()
      terminal.drawing.shift()?.()
      terminal.type('\x1b[?1;2c')
      expect(api.shell.write).toHaveBeenCalledExactlyOnceWith({
        shellId: '1',
        data: '\x1b[?1;2c',
        connection: expect.any(String)
      })
      wrapper.unmount()
    })

    it('bestätigt eine gezeichnete Wiedergabe nach dem Abbau nicht mehr', async () => {
      const { wrapper, api } = await mountKept('x'.repeat(6000))
      const terminal = xterm.instances[0]!
      wrapper.unmount()
      terminal.drawn()
      expect(api.shell.ack).not.toHaveBeenCalled()
    })

    it('Ausgabe und Ende einer alten Verbindung erreichen das neue Terminal nicht', async () => {
      const { wrapper, api } = mountShell()
      await flushPromises()
      const late = '11c32579-2b7c-42d7-9e97-181c3100ec84'
      api.emitFor('shell.data', '1', { shellId: '1', connection: late, phase: 'replay', data: 'alt' })
      api.emitFor('shell.exit', '1', {
        shellId: '1',
        connection: late,
        exit: { kind: 'exited', code: 0, beforeOutput: false, killed: false }
      })
      expect(xterm.instances[0]!.written).toEqual([])
      expect(useShellsStore().byId('1')?.state).toBe('open')
      wrapper.unmount()
    })
  })

  describe('Tasten unter Windows und Linux wie im Terminal einer Session', () => {
    async function mountOnWindows() {
      const mounted = mountWithApp(ShellTerminal, {
        props: { shellId: '1', fullscreen: true },
        api: {
          host: { id: 'win32' },
          shell: { open: () => Promise.resolve(opened) },
          clipboard: {
            readPaste: () => Promise.resolve({ kind: 'text', text: 'kopiert' }),
            writeText: () => Promise.resolve({ ok: true })
          }
        },
        attach: true
      })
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

    it.each([false, true])('verwirft altes Einfügen nach einem Feldwechsel (Rückkehr: %s)', async (returns) => {
      const { wrapper, api, terminal } = await mountOnWindows()
      let paste!: (value: { kind: 'text'; text: string }) => void
      api.clipboard.readPaste.mockReturnValueOnce(new Promise((resolve) => (paste = resolve)))
      terminal.keyHandler!(key({ key: 'v', code: 'KeyV', ctrlKey: true }))

      const shells = useShellsStore()
      shells.openNew()
      if (returns) await shells.show('1')
      paste({ kind: 'text', text: 'verspätet' })
      await flushPromises()

      expect(terminal.pasted).toEqual([])
      wrapper.unmount()
    })

    it('Umschalt+Enter schickt eine neue Zeile an die Shell; Buchstaben und Menü-Kürzel bleiben, wo sie hingehören', async () => {
      const { wrapper, api, terminal } = await mountOnWindows()
      expect(terminal.keyHandler!(key({ key: 'Enter', shiftKey: true }))).toBe(false)
      expect(api.shell.write).toHaveBeenCalledWith({ shellId: '1', data: '\n', connection: expect.any(String) })
      expect(terminal.keyHandler!(key({ key: 'a', code: 'KeyA' }))).toBe(true)
      const menu = key({ key: 'ArrowLeft', ctrlKey: true, altKey: true, cancelable: true })
      expect(terminal.keyHandler!(menu)).toBe(false)
      expect(menu.defaultPrevented).toBe(false)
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
