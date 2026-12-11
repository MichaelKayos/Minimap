import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi } from '@tests/unit/fake-api'
import { startFileDrag, startSessionDrag } from '@src/renderer/src/explorer/file-drag'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { sid } from '@tests/fakes/session-id'
import type { HostInfo } from '@src/shared/host'
import { useViewStore } from '@src/renderer/src/stores/view'
import ShellTerminal from '@src/renderer/src/components/terminal/ShellTerminal.vue'

/** xterm.js zeichnet in happy-dom nicht; das Fake merkt sich, was geschieht. */
const xterm = vi.hoisted(() => ({
  instances: [] as {
    written: string[]
    opened: boolean
    disposed: boolean
    focused: boolean
    type(data: string): void
    resize(cols: number, rows: number): void
    selection: string
    pasted: string[]
    keyHandler: ((event: KeyboardEvent) => boolean) | undefined
    element: HTMLElement | undefined
    drawn(): void
    setTitle(title: string): void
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
    element: HTMLElement | undefined
    open(element: HTMLElement): void {
      this.opened = true
      this.element = element
    }
    /** Was xterm noch zeichnet; `drawn()` ruft die Rückrufe wie nach dem Zeichnen. */
    drawing: (() => void)[] = []
    write(data: string, done?: () => void): void {
      this.written.push(data)
      if (done) this.drawing.push(done)
    }
    drawn(): void {
      this.drawing.splice(0).forEach((done) => done())
    }
    focus(): void {
      this.focused = true
    }
    blur(): void {
      this.focused = false
    }
    selection = ''
    pasted: string[] = []
    keyHandler: ((event: KeyboardEvent) => boolean) | undefined
    attachCustomKeyEventHandler(handler: (event: KeyboardEvent) => boolean): void {
      this.keyHandler = handler
    }
    hasSelection(): boolean {
      return this.selection !== ''
    }
    getSelection(): string {
      return this.selection
    }
    clearSelection(): void {
      this.selection = ''
    }
    paste(text: string): void {
      this.pasted.push(text)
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
    private onTitleListener: ((title: string) => void) | undefined
    onTitleChange(listener: (title: string) => void) {
      this.onTitleListener = listener
      return { dispose: () => (this.onTitleListener = undefined) }
    }
    /** Wie eine Titel-Sequenz (OSC 0/2) der Shell. */
    setTitle(title: string): void {
      this.onTitleListener?.(title)
    }
    resize(cols: number, rows: number): void {
      this.onResizeListener?.({ cols, rows })
    }
  }
}))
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
function mountShell(fullscreen = true, startIn?: string) {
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
    expect(api.shell.open).toHaveBeenCalledWith({ shellId: '1', size: { cols: 80, rows: 24 } })
    expect(useShellsStore().byId('1')).toMatchObject({ shell: 'pwsh', folder: 'C:\\arbeit\\projekt' })
    expect(xterm.instances[0]!.focused).toBe(true)
    expect(wrapper.find('.start-steps').exists()).toBe(false)
    wrapper.unmount()
  })

  it('„Terminal hier öffnen“: schickt den Ordner mit, den der Hauptprozess prüft (terminal/46)', async () => {
    const { wrapper, api } = mountShell(true, 'src/main')
    await flushPromises()
    expect(api.shell.open).toHaveBeenCalledWith({ shellId: '1', size: { cols: 80, rows: 24 }, folder: 'src/main' })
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
    api.emitFor('shell.data', '2', { shellId: '2', data: 'fremd' })
    api.emitFor('shell.data', '1', { shellId: '1', data: 'PS C:\\arbeit\\projekt> ' })
    await flushPromises()
    expect(xterm.instances[0]!.written).toEqual(['PS C:\\arbeit\\projekt> '])
    expect(wrapper.find('.connecting').exists()).toBe(false)
    wrapper.unmount()
  })

  it('bestätigt gezeichnete Ausgabe in Stücken, erst nach dem Zeichnen (Flusskontrolle)', async () => {
    const { wrapper, api } = mountShell()
    await flushPromises()
    api.emitFor('shell.data', '1', { shellId: '1', data: 'y'.repeat(3_000) })
    api.emitFor('shell.data', '1', { shellId: '1', data: 'y'.repeat(3_000) })
    await flushPromises()
    expect(api.shell.ack).not.toHaveBeenCalled()
    xterm.instances[0]!.drawn()
    expect(api.shell.ack).toHaveBeenCalledExactlyOnceWith({ shellId: '1', chars: 6_000 })
    wrapper.unmount()
  })

  it('im verborgenen Fenster bestätigt es beim Empfang; beim Verbergen auch, was xterm noch zeichnet', async () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    try {
      const { wrapper, api } = mountShell()
      await flushPromises()
      api.emitFor('shell.data', '1', { shellId: '1', data: 'y'.repeat(70_000) })
      await flushPromises()
      expect(api.shell.ack).not.toHaveBeenCalled()
      // Minimiert: xterm zeichnet nur noch gebremst, die Shell soll trotzdem weiterlaufen.
      visibility.mockReturnValue('hidden')
      document.dispatchEvent(new Event('visibilitychange'))
      expect(api.shell.ack).toHaveBeenLastCalledWith({ shellId: '1', chars: 70_000 })
      api.emitFor('shell.data', '1', { shellId: '1', data: 'y'.repeat(6_000) })
      await flushPromises()
      expect(api.shell.ack).toHaveBeenLastCalledWith({ shellId: '1', chars: 6_000 })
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
    expect(api.shell.write).toHaveBeenCalledWith({ shellId: '1', data: 'dir\r' })
    expect(api.shell.resize).toHaveBeenCalledWith({ shellId: '1', size: { cols: 100, rows: 30 } })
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
    async function mountKept(replay: string) {
      const pinia = createPinia()
      setActivePinia(pinia)
      const api = useFakeApi(
        createFakeApi({
          shell: {
            kept: () => Promise.resolve([{ shellId: '1', shell: 'pwsh', folder: 'C:\\arbeit\\projekt', ended: false }]),
            open: () => {
              if (replay) api.emitFor('shell.data', '1', { shellId: '1', data: replay })
              return Promise.resolve(opened)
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

    it('was xterm.js auf Anfragen im Puffer antwortet, geht nicht an die Shell; nach dem Puffer wieder alles', async () => {
      const { wrapper, api } = await mountKept('PS C:\\arbeit> \x1b[c\x1b]11;?\x07')
      const terminal = xterm.instances[0]!
      expect(terminal.written).toEqual(['PS C:\\arbeit> \x1b[c\x1b]11;?\x07'])
      terminal.type('\x1b[?1;2c')
      expect(api.shell.write).not.toHaveBeenCalled()
      terminal.drawn()
      terminal.type('dir\r')
      expect(api.shell.write).toHaveBeenCalledExactlyOnceWith({ shellId: '1', data: 'dir\r' })
      wrapper.unmount()
    })

    it('ebenso, wenn eine Shell dieser Seite ein neues Terminal bekommt (neu eingehängt)', async () => {
      const first = mountShell()
      await flushPromises()
      first.api.emitFor('shell.data', '1', { shellId: '1', data: 'PS> ' })
      first.wrapper.unmount()
      first.api.shell.open.mockImplementation(() => {
        first.api.emitFor('shell.data', '1', { shellId: '1', data: 'PS> \x1b[6n' })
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
      expect(first.api.shell.write).toHaveBeenCalledExactlyOnceWith({ shellId: '1', data: 'dir\r' })
      again.wrapper.unmount()
    })

    it('ohne Puffer antwortet es ab der Antwort auf `shell.open`', async () => {
      const { wrapper, api } = await mountKept('')
      xterm.instances[0]!.type('dir\r')
      expect(api.shell.write).toHaveBeenCalledExactlyOnceWith({ shellId: '1', data: 'dir\r' })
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

    it('Umschalt+Enter schickt eine neue Zeile an die Shell; Buchstaben und Menü-Kürzel bleiben, wo sie hingehören', async () => {
      const { wrapper, api, terminal } = await mountOnWindows()
      expect(terminal.keyHandler!(key({ key: 'Enter', shiftKey: true }))).toBe(false)
      expect(api.shell.write).toHaveBeenCalledWith({ shellId: '1', data: '\n' })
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
  })

  describe('Dateien und Ordner hineinziehen (terminal/59)', () => {
    /** Wie im Fenster: Die Kachel oder das Feld gibt dem Terminal seine Stelle (`target`). */
    async function mountWithTarget(
      fullscreen: boolean,
      {
        system = 'linux',
        shell = 'zsh',
        root = '/home/ich/Minimap'
      }: { system?: HostInfo['id']; shell?: string; root?: string } = {}
    ) {
      const target = document.createElement('div')
      document.body.append(target)
      const mounted = mountWithApp(ShellTerminal, {
        props: { shellId: '1', fullscreen, target },
        api: {
          host: { id: system },
          shell: { open: () => Promise.resolve({ ok: true, shell, folder: root }) },
          pathOfFile: (file: File) => `/home/ich/Downloads/${file.name}`
        },
        // Wirklich an seine Stelle: Das Ziehen kommt dort an.
        stubs: { teleport: false },
        attach: true
      })
      useEnvironmentStore().environment = { name: 'Minimap', path: root }
      useShellsStore().openNew()
      if (!fullscreen) void useViewStore().park()
      await flushPromises()
      return { ...mounted, target, terminal: xterm.instances[0]! }
    }

    function dragOn(type: string, target: Element, data: DataTransfer): DragEvent {
      const event = new DragEvent(type, { bubbles: true, cancelable: true })
      // happy-dom übernimmt `dataTransfer` nicht aus den Angaben.
      Object.defineProperty(event, 'dataTransfer', { value: data })
      target.dispatchEvent(event)
      return event
    }

    function fromTree(path: string, kind: 'file' | 'folder' = 'file'): DataTransfer {
      const data = new DataTransfer()
      startFileDrag(data, `@${path}`, path, kind)
      return data
    }

    /** Dateien aus dem Dateimanager des Systems: nur `Files`, die Pfade gibt `api.pathOfFile`. */
    function fromSystem(...names: string[]): DataTransfer {
      const files = names.map((name) => new File(['x'], name))
      return { types: ['Files'], files, getData: () => '', dropEffect: 'none' } as unknown as DataTransfer
    }

    /** Die Fläche des Terminals; in der Kachel ist sie `inert`, das Ziehen landet an seiner Stelle. */
    const surface = (target: HTMLElement) => target.querySelector('.terminal-surface')!

    it('im Feld: fügt den absoluten Pfad einer Datei aus dem Baum ein, ohne abzuschicken, und gibt die Tastatur', async () => {
      const { wrapper, target, terminal } = await mountWithTarget(true)
      terminal.focused = false
      const over = dragOn('dragover', surface(target), fromTree("docs/it's.md"))
      expect(over.defaultPrevented).toBe(true)
      await flushPromises()
      expect(surface(target).classList.contains('drop-ready')).toBe(true)
      const drop = dragOn('drop', surface(target), fromTree("docs/it's.md"))
      expect(drop.defaultPrevented).toBe(true)
      expect(terminal.pasted).toEqual(["'/home/ich/Minimap/docs/it'\\''s.md' "])
      await flushPromises()
      expect(surface(target).classList.contains('drop-ready')).toBe(false)
      expect(terminal.focused).toBe(true)
      // Nicht als einzelne Tasten: Die Shell bekommt es nur über `paste`.
      expect(xterm.instances[0]!.written).toEqual([])
      wrapper.unmount()
      target.remove()
    })

    it('im Feld: ein Ordner aus dem Baum geht ebenso, in PowerShell mit \\ und geschütztem $', async () => {
      const { wrapper, target, terminal } = await mountWithTarget(true, {
        system: 'win32',
        shell: 'pwsh',
        root: 'C:\\Projekte\\Minimap'
      })
      dragOn('drop', surface(target), fromTree('src/$neu', 'folder'))
      expect(terminal.pasted).toEqual(['"C:\\Projekte\\Minimap\\src\\`$neu" '])
      wrapper.unmount()
      target.remove()
    })

    it('in der Kachel: nimmt an seiner Stelle an, mehrere Dateien von außen durch Leerzeichen getrennt, ohne Tastatur', async () => {
      const { wrapper, target, terminal } = await mountWithTarget(false)
      expect(dragOn('dragover', target, fromSystem('a b.txt', 'c.md')).defaultPrevented).toBe(true)
      dragOn('drop', target, fromSystem('a b.txt', 'c.md'))
      expect(terminal.pasted).toEqual(["'/home/ich/Downloads/a b.txt' '/home/ich/Downloads/c.md' "])
      expect(terminal.focused).toBe(false)
      wrapper.unmount()
      target.remove()
    })

    it('eine beendete Shell nimmt nichts an', async () => {
      const { wrapper, api, target, terminal } = await mountWithTarget(true)
      api.emitFor('shell.exit', '1', {
        shellId: '1',
        exit: { kind: 'exited', code: 2, beforeOutput: false, killed: false }
      })
      expect(dragOn('dragover', target, fromTree('a.md')).defaultPrevented).toBe(false)
      expect(dragOn('drop', target, fromSystem('a.txt')).defaultPrevented).toBe(false)
      expect(terminal.pasted).toEqual([])
      wrapper.unmount()
      target.remove()
    })

    it('vor der Antwort auf `shell.open` nimmt sie nichts an: Ihr Name fehlt noch', async () => {
      const target = document.createElement('div')
      document.body.append(target)
      const { wrapper } = mountWithApp(ShellTerminal, {
        props: { shellId: '1', fullscreen: true, target },
        api: { shell: { open: () => new Promise(() => {}) } },
        attach: true
      })
      useShellsStore().openNew()
      await flushPromises()
      expect(dragOn('dragover', target, fromTree('a.md')).defaultPrevented).toBe(false)
      wrapper.unmount()
      target.remove()
    })

    it('Fremdes, ein nachgemachter Zug aus dem Baum und eine Session fügen nichts ein', async () => {
      const { wrapper, target, terminal } = await mountWithTarget(true)
      const text = new DataTransfer()
      text.setData('text/plain', 'echo fremd\r')
      expect(dragOn('dragover', target, text).defaultPrevented).toBe(false)
      const fake = new DataTransfer()
      fake.setData('application/x-minimap-file', 'erfunden')
      dragOn('drop', target, fake)
      const session = new DataTransfer()
      startSessionDrag(session, sid('abc'))
      expect(dragOn('dragover', target, session).defaultPrevented).toBe(false)
      dragOn('drop', target, session)
      expect(terminal.pasted).toEqual([])
      wrapper.unmount()
      target.remove()
    })

    it('ein Pfad mit Steuerzeichen von außen fällt weg', async () => {
      const { wrapper, target, terminal } = await mountWithTarget(true)
      dragOn('drop', target, fromSystem('boese\rrm -rf x', 'gut.txt'))
      expect(terminal.pasted).toEqual(["'/home/ich/Downloads/gut.txt' "])
      wrapper.unmount()
      target.remove()
    })

    it('Verlassen, Ende des Zugs und Abbau nehmen die Hervorhebung; danach hört die Stelle nicht mehr zu', async () => {
      const { wrapper, target, terminal } = await mountWithTarget(true)
      dragOn('dragover', target, fromTree('a.md'))
      await flushPromises()
      expect(surface(target).classList.contains('drop-ready')).toBe(true)
      dragOn('dragleave', target, fromTree('a.md'))
      await flushPromises()
      expect(surface(target).classList.contains('drop-ready')).toBe(false)
      const drag = useDragStore()
      dragOn('dragover', target, fromTree('a.md'))
      await flushPromises()
      expect(surface(target).classList.contains('drop-ready')).toBe(true)
      drag.fileDragStarted()
      await new Promise((done) => setTimeout(done, 0))
      drag.fileDragEnded()
      await flushPromises()
      expect(surface(target).classList.contains('drop-ready')).toBe(false)
      wrapper.unmount()
      expect(dragOn('dragover', target, fromTree('a.md')).defaultPrevented).toBe(false)
      expect(terminal.pasted).toEqual([])
      target.remove()
    })
  })
})
