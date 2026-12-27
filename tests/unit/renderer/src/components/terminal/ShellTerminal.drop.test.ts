import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { startFileDrag, startSessionDrag } from '@src/renderer/src/explorer/file-drag'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { sid } from '@tests/fakes/session-id'
import type { HostInfo } from '@src/shared/host'
import { useViewStore } from '@src/renderer/src/stores/view'
import ShellTerminal from '@src/renderer/src/components/terminal/ShellTerminal.vue'
import { xterm } from './xterm.testutil'
import { openedConnection, openTerminal } from '@tests/fakes/terminal-id'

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

describe('ShellTerminal: Dateien und Ordner hineinziehen (terminal/61)', () => {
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
    if (!fullscreen) void useViewStore().navigate({ type: 'grid' })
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

  it('in der Kachel: ein Ordner aus dem Baum geht als absoluter Pfad, ohne Tastatur (testing/42)', async () => {
    const { wrapper, target, terminal } = await mountWithTarget(false)
    expect(dragOn('dragover', target, fromTree('docs', 'folder')).defaultPrevented).toBe(true)
    dragOn('drop', target, fromTree('docs', 'folder'))
    expect(terminal.pasted).toEqual(["'/home/ich/Minimap/docs' "])
    expect(terminal.focused).toBe(false)
    wrapper.unmount()
    target.remove()
  })

  it('eine beendete Shell nimmt nichts an', async () => {
    const { wrapper, api, target, terminal } = await mountWithTarget(true)
    const terminalId = openTerminal(api, openedConnection(api), 1, 'shell')
    api.emitFor('terminal.exit', terminalId, {
      terminalId,
      kind: 'shell',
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
