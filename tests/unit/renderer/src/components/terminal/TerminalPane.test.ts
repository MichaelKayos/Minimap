import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { AttachSessionResult, PtyExit } from '@src/shared/terminal'
import TerminalPane from '@src/renderer/src/components/terminal/TerminalPane.vue'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { session } from '@tests/unit/builders'
import { createFakeApi } from '@tests/unit/fake-api'
import { terminal } from '@src/shared/contract/terminal'
import { Failed } from '@src/shared/failure'
import { explorer } from '@src/shared/contract/explorer'
import type { ILink, ILinkProvider, ITerminalOptions } from '@xterm/xterm'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import { useViewStore } from '@src/renderer/src/stores/view'
import { sid } from '@tests/fakes/session-id'

/**
 * xterm.js zeichnet in happy-dom nicht; das Fake merkt sich, was ins Terminal
 * geschrieben wird, seine Optionen und die Link-Anbieter. `lines` ist der
 * Puffer, eine Zelle je Zeichen.
 */
const xterm = vi.hoisted(() => ({
  instances: [] as {
    written: string[]
    init: ITerminalOptions
    linkProviders: ILinkProvider[]
    lines: string[]
    pasted: string[]
    focus: ReturnType<typeof vi.fn>
    keyHandler?: (event: KeyboardEvent) => boolean
  }[]
}))

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80
    rows = 24
    options: { cursorBlink?: boolean } = {}
    written: string[] = []
    linkProviders: ILinkProvider[] = []
    lines: string[] = []
    pasted: string[] = []
    focus = vi.fn()
    element: HTMLElement | undefined
    keyHandler?: (event: KeyboardEvent) => boolean
    get buffer() {
      const lines = this.lines
      const lineOf = (text: string) => ({
        isWrapped: false,
        length: text.length,
        getCell: (x: number) => ({ getChars: () => text[x] ?? '', getWidth: () => 1 }),
        translateToString: (_trim?: boolean, start = 0, end?: number) => text.slice(start, end)
      })
      return {
        active: {
          length: lines.length,
          getLine: (y: number) => (lines[y] === undefined ? undefined : lineOf(lines[y]))
        }
      }
    }
    readonly init: ITerminalOptions
    constructor(init: ITerminalOptions) {
      this.init = init
      xterm.instances.push(this)
    }
    registerLinkProvider(provider: ILinkProvider) {
      this.linkProviders.push(provider)
      return { dispose: (): void => void this.linkProviders.splice(this.linkProviders.indexOf(provider), 1) }
    }
    loadAddon(): void {}
    open(element: HTMLElement): void {
      this.element = element
    }
    write(data: string, done?: () => void): void {
      if (data) this.written.push(data)
      done?.()
    }
    blur(): void {}
    dispose(): void {}
    paste(text: string): void {
      this.pasted.push(text)
    }
    hasSelection(): boolean {
      return false
    }
    attachCustomKeyEventHandler(handler: (event: KeyboardEvent) => boolean): void {
      this.keyHandler = handler
    }
    onData() {
      return { dispose(): void {} }
    }
    onResize() {
      return { dispose(): void {} }
    }
  }
}))
vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    readonly fit = (): void => undefined
  }
}))
vi.mock('@xterm/addon-web-links', () => ({ WebLinksAddon: class {} }))
vi.mock('@xterm/addon-webgl', () => ({ WebglAddon: class {} }))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))
vi.mock('@src/renderer/src/composables/use-terminal-font', () => ({
  loadTerminalFont: () => Promise.resolve()
}))

beforeEach(() => {
  xterm.instances.length = 0
  // happy-dom kennt `document.fonts` nicht; das Terminal wartet darauf vor dem Anhängen.
  Object.defineProperty(document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true })
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, 0))
})

const exited = { kind: 'exited', code: 0, beforeOutput: false, killed: false } as const

describe('TerminalPane: verspätetes Einfügen', () => {
  it.each(['gleich', 'wechselt', 'zurück'] as const)('prüft den Fokuswunsch, wenn das Feld %s bleibt', async (how) => {
    const { wrapper, api } = mountWithApp(TerminalPane, {
      props: { sessionId: sid('a'), fullscreen: true },
      api: {
        host: { id: 'win32' },
        terminal: { attach: () => Promise.resolve({ ok: true, attached: true }) }
      },
      attach: true
    })
    const store = useTerminalsStore()
    await store.open(sid('a'))
    await flushPromises()
    const terminal = xterm.instances[0]!
    let paste!: (value: { kind: 'text'; text: string }) => void
    api.clipboard.readPaste.mockReturnValueOnce(new Promise((resolve) => (paste = resolve)))
    terminal.keyHandler!(new KeyboardEvent('keydown', { key: 'v', ctrlKey: true }))

    if (how !== 'gleich') await store.open(sid('b'))
    if (how === 'zurück') await store.open(sid('a'))
    await flushPromises()
    terminal.focus.mockClear()
    paste({ kind: 'text', text: 'aus der Zwischenablage' })
    await flushPromises()

    expect(terminal.pasted).toEqual(how === 'gleich' ? ['aus der Zwischenablage'] : [])
    expect(terminal.focus).toHaveBeenCalledTimes(how === 'gleich' ? 1 : 0)
    wrapper.unmount()
  })
})

describe('TerminalPane: verspätetes Anhängen', () => {
  it('holt bei einer neueren Fenstersuche das frühere Attach-Fenster nicht mehr nach vorn', async () => {
    let reply!: (result: AttachSessionResult) => void
    const pending = new Promise<AttachSessionResult>((resolve) => (reply = resolve))
    const { wrapper, api } = mountWithApp(TerminalPane, {
      props: { sessionId: sid('a'), fullscreen: true },
      api: { terminal: { attach: () => pending, showElsewhere: () => Promise.resolve(false) } },
      attach: true
    })
    const store = useTerminalsStore()
    await store.open(sid('a'))
    await vi.waitFor(() => expect(api.terminal.attach).toHaveBeenCalledOnce())
    let answer!: (result: { permit: number }) => void
    api.terminal.showElsewhere.mockClear().mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    api.terminal.focusElsewhere.mockResolvedValue(true)
    const later = store.open(sid('b'))

    reply({ ok: true, attached: false })
    await flushPromises()
    expect(api.terminal.showElsewhere).toHaveBeenCalledExactlyOnceWith('b')

    answer({ permit: 2 })
    await later
    expect(api.terminal.focusElsewhere).toHaveBeenCalledExactlyOnceWith(2)
    wrapper.unmount()
  })

  it('zeichnet Ausgabe nur von der aktuellen Verbindung derselben Session', async () => {
    const sessionId = sid('a')
    const { wrapper, api } = mountWithApp(TerminalPane, {
      props: { sessionId, fullscreen: true },
      api: { terminal: { attach: () => Promise.resolve({ ok: true, attached: true }) } },
      attach: true
    })
    await vi.waitFor(() => expect(api.terminal.attach).toHaveBeenCalledOnce())
    const connection = api.terminal.attach.mock.calls[0]![0].connection!

    api.emitFor('terminal.data', sessionId, { sessionId, connection: crypto.randomUUID(), data: 'alt' })
    api.emitFor('terminal.data', sessionId, { sessionId, connection, data: 'aktuell' })

    expect(xterm.instances[0]!.written).toEqual(['aktuell'])
    wrapper.unmount()
  })

  it.each([false, true])(
    'holt ein anderes Fenster nur beim aktuellen Fokuswunsch nach vorn (Wechsel: %s)',
    async (switches) => {
      let reply!: (result: AttachSessionResult) => void
      const pending = new Promise<AttachSessionResult>((resolve) => (reply = resolve))
      const { wrapper, api } = mountWithApp(TerminalPane, {
        props: { sessionId: sid('a'), fullscreen: true },
        api: { terminal: { attach: () => pending, showElsewhere: () => Promise.resolve(false) } },
        attach: true
      })
      const view = useViewStore()
      await useTerminalsStore().open(sid('a'))
      await vi.waitFor(() => expect(api.terminal.attach).toHaveBeenCalledOnce())
      if (switches) {
        view.splitAt({ pane: 'root', edge: 'right' }, { kind: 'session', id: sid('b'), reading: false })
        expect(view.activeTerminal).toBe('b')
      }
      api.terminal.showElsewhere.mockClear()
      reply({ ok: true, attached: false })
      await flushPromises()

      expect(api.terminal.showElsewhere.mock.calls).toEqual(switches ? [] : [['a']])
      expect(view.activeTerminal).toBe(switches ? 'b' : undefined)
      wrapper.unmount()
    }
  )
})

describe('TerminalPane: Hinweis zum Ende', () => {
  async function mounted(language: 'de' | 'en') {
    const result = mountWithApp(TerminalPane, {
      props: { sessionId: sid('a'), fullscreen: true },
      attach: true,
      language
    })
    await flushPromises()
    return { ...result, terminal: xterm.instances[0]! }
  }

  it.each([
    ['de', { kind: 'open-failed', error: 'Error: EINVAL' }, 'Öffnen nicht möglich: Error: EINVAL\r\n'],
    ['de', { kind: 'start-timeout' }, 'Zeitlimit beim Verbinden des Terminals überschritten.\r\n'],
    ['de', { kind: 'host-lost' }, '\r\nDie Terminalverbindung ist abgebrochen.\r\n'],
    ['de', { ...exited, code: 1, beforeOutput: true }, 'Das Terminal konnte nicht gestartet werden (Code 1).\r\n'],
    ['en', { kind: 'open-failed', error: 'Error: EINVAL' }, 'Could not open: Error: EINVAL\r\n'],
    ['en', { kind: 'start-timeout' }, 'Connecting the terminal took too long.\r\n'],
    ['en', { kind: 'host-lost' }, '\r\nThe terminal connection was lost.\r\n'],
    ['en', { ...exited, code: 1, beforeOutput: true }, 'The terminal could not be started (code 1).\r\n']
  ] as const)('zeigt es in der Sprache der App (%s: %o)', async (language, exit: PtyExit, text) => {
    const { wrapper, api, terminal } = await mounted(language)
    api.emitFor('terminal.exit', 'a', { sessionId: sid('a'), exit })
    expect(terminal.written[0]).toBe(text)
    wrapper.unmount()
  })

  it('schreibt zu einem gewöhnlichen Ende keinen Hinweis', async () => {
    const { wrapper, api, terminal } = await mounted('de')
    api.emitFor('terminal.exit', 'a', { sessionId: sid('a'), exit: exited })
    expect(terminal.written).toEqual([])
    wrapper.unmount()
  })
})

describe('TerminalPane: Abbau (terminal/28)', () => {
  it('meldet beim Abbau das Ende seines attach', async () => {
    const { wrapper, api } = mountWithApp(TerminalPane, {
      props: { sessionId: sid('a'), fullscreen: true },
      attach: true
    })
    await flushPromises()
    wrapper.unmount()
    expect(api.terminal.detach).toHaveBeenCalledExactlyOnceWith({ sessionId: 'a', connection: expect.any(String) })
  })

  it('zog es nach /clear zur neuen ID, nennt es diese', async () => {
    const { wrapper, api } = mountWithApp(TerminalPane, {
      props: { sessionId: sid('a'), fullscreen: true },
      attach: true
    })
    await flushPromises()
    const store = useTerminalsStore()
    store.add(sid('a'))
    store.syncWithSessions([session({ id: 'b', replaces: ['a'], location: 'background' })])
    wrapper.unmount()
    expect(api.terminal.detach).toHaveBeenCalledExactlyOnceWith({
      sessionId: 'a',
      movedTo: 'b',
      connection: expect.any(String)
    })
  })

  it.each([false, true])('eine alte Antwort räumt nur ihren eigenen Aufbau auf (zugesagt: %s)', async (attached) => {
    let reply!: (result: AttachSessionResult) => void
    const pending = new Promise<AttachSessionResult>((resolve) => (reply = resolve))
    const api = createFakeApi()
    api.terminal.attach.mockReturnValueOnce(pending).mockResolvedValue({ ok: true, attached: true })
    const props = { sessionId: sid('a'), fullscreen: true }
    const original = mountWithApp(TerminalPane, { props, attach: true, api })
    const store = useTerminalsStore()
    store.add(props.sessionId)
    const done = vi.spyOn(store, 'attachDone')
    await vi.waitFor(() => expect(api.terminal.attach).toHaveBeenCalledOnce())
    const old = api.terminal.attach.mock.calls[0]![0].connection
    original.wrapper.unmount()
    const current = mountWithApp(TerminalPane, { props, attach: true, api, pinia: original.pinia })
    await vi.waitFor(() => expect(api.terminal.attach).toHaveBeenCalledTimes(2))
    expect(api.terminal.attach.mock.calls[1]![0].connection).not.toBe(old)
    done.mockClear()
    reply({ ok: true, attached })
    await flushPromises()

    expect(done).not.toHaveBeenCalled()
    expect(api.terminal.detach.mock.calls).toEqual(
      Array.from({ length: attached ? 2 : 1 }, () => [{ sessionId: props.sessionId, connection: old }])
    )
    current.wrapper.unmount()
  })
})

describe('TerminalPane: Anhängen scheitert (sessions/50)', () => {
  const message = 'Die Terminalverbindung ließ sich nicht vollständig trennen.'

  async function failedWith(answer: () => AttachSessionResult): Promise<string[]> {
    const api = createFakeApi()
    api.answer(terminal.attach, answer)
    const { wrapper } = mountWithApp(TerminalPane, {
      props: { sessionId: sid('a'), fullscreen: true },
      attach: true,
      api
    })
    const written = xterm.instances.at(-1)!.written
    // Das Anhängen wartet auf Schrift und Layout (`calmLayout`), dann auf die Antwort.
    await vi.waitFor(() => expect(written.join('')).toContain('Öffnen nicht möglich'))
    wrapper.unmount()
    return written
  }

  it('zeigt `busy` als Ergebnis mit demselben Satz wie früher als abgelehnte Anfrage', async () => {
    const asResult = await failedWith(() => ({ ok: false, failure: { kind: 'busy', message } }))
    const asRejection = await failedWith(() => {
      throw new Failed('busy', message)
    })
    expect(asResult.join('')).toContain(`Öffnen nicht möglich: ${message}`)
    expect(asResult).toEqual(asRejection)
  })
})

describe('TerminalPane: Dateipfade als Links (terminal/59)', () => {
  /** Ein Terminal der Session `a` in der Umgebung `C:\\umgebung` (Windows); `files` sind die vorhandenen Dateien. */
  async function mounted(fullscreen: boolean, files: string[] = ['src/foo.ts']) {
    const api = createFakeApi()
    api.answer(explorer.existingFiles, (entries) => entries.map((entry) => (files.includes(entry) ? entry : null)))
    const result = mountWithApp(TerminalPane, { props: { sessionId: sid('a'), fullscreen }, attach: true, api })
    useEnvironmentStore().environment = { name: 'umgebung', path: 'C:\\umgebung' }
    const showFile = vi.spyOn(useViewStore(), 'showFile').mockResolvedValue()
    const reveal = vi.spyOn(useExplorerStore(), 'reveal')
    await flushPromises()
    const terminal = xterm.instances.at(-1)!
    const linksAt = (y: number): Promise<ILink[] | undefined> =>
      new Promise((done) => terminal.linkProviders[0]!.provideLinks(y, done))
    return { ...result, terminal, showFile, reveal, linksAt }
  }

  const click = new MouseEvent('click')
  const range = { start: { x: 1, y: 1 }, end: { x: 1, y: 1 } }

  it('öffnet einen Dateipfad im Feld wie Cmd+P und zeigt die Datei im Explorer', async () => {
    const { wrapper, terminal, showFile, reveal, linksAt } = await mounted(true)
    terminal.lines = ['● Update(C:\\umgebung\\src\\foo.ts:12)']
    const [link] = (await linksAt(1)) ?? []
    expect(link?.text).toBe('C:\\umgebung\\src\\foo.ts:12')
    link!.activate(click, link!.text)
    await flushPromises()
    expect(showFile).toHaveBeenCalledExactlyOnceWith('src/foo.ts', { line: 12 })
    expect(reveal).toHaveBeenCalledExactlyOnceWith('src/foo.ts')
    wrapper.unmount()
  })

  it.each([
    [':42', { line: 42 }],
    [':42-50', { line: 42 }],
    [':42:7', { line: 42, column: 7 }]
  ])('springt bei pfad%s zur Zeile (terminal/60)', async (suffix, target) => {
    const { wrapper, terminal, showFile, linksAt } = await mounted(true)
    terminal.lines = [`siehe C:\\umgebung\\src\\foo.ts${suffix}`]
    const [link] = (await linksAt(1)) ?? []
    link!.activate(click, link!.text)
    await flushPromises()
    expect(showFile).toHaveBeenCalledOnce()
    expect(showFile.mock.calls[0]).toStrictEqual(['src/foo.ts', target])
    wrapper.unmount()
  })

  it('löst einen relativen Pfad gegen den Arbeitsordner der Session auf', async () => {
    const { wrapper, terminal, showFile, linksAt } = await mounted(true, ['web/src/foo.ts'])
    useTerminalsStore().syncWithSessions([session({ id: 'a', cwd: 'C:\\umgebung\\web' })])
    terminal.lines = ['Read(src/foo.ts)']
    const [link] = (await linksAt(1)) ?? []
    link!.activate(click, link!.text)
    await flushPromises()
    expect(showFile).toHaveBeenCalledExactlyOnceWith('web/src/foo.ts', undefined)
    wrapper.unmount()
  })

  it('macht in der Kachel keine Links und öffnet nichts', async () => {
    const { wrapper, api, terminal, showFile, linksAt } = await mounted(false)
    terminal.lines = ['src/foo.ts']
    expect(await linksAt(1)).toBeUndefined()
    await terminal.init.linkHandler!.activate(click, 'file:///C:/umgebung/src/foo.ts', range)
    await flushPromises()
    expect(api.explorer.existingFiles).not.toHaveBeenCalled()
    expect(showFile).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('meldet den Link-Anbieter beim Abbau ab', async () => {
    const { wrapper, terminal } = await mounted(true)
    expect(terminal.linkProviders).toHaveLength(1)
    wrapper.unmount()
    expect(terminal.linkProviders).toHaveLength(0)
  })

  it('öffnet einen OSC-8-Link mit file:// in der Umgebung in der App, nie im System', async () => {
    const { wrapper, api, terminal, showFile, reveal } = await mounted(true)
    const handler = terminal.init.linkHandler!
    expect(handler.allowNonHttpProtocols).toBe(true)
    handler.activate(click, 'file:///C:/umgebung/src/foo.ts', range)
    await flushPromises()
    expect(showFile).toHaveBeenCalledExactlyOnceWith('src/foo.ts', undefined)
    expect(reveal).toHaveBeenCalledExactlyOnceWith('src/foo.ts')
    for (const uri of ['file:///C:/Windows/win.ini', 'file:///C:/umgebung/src/weg.ts', 'mailto:a@example.com']) {
      handler.activate(click, uri, range)
    }
    await flushPromises()
    expect(showFile).toHaveBeenCalledOnce()
    expect(api.app.openExternal).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('zeigt bei einem Dateilink keinen Tooltip, bei einem Web-Link sein Ziel', async () => {
    const { wrapper, terminal } = await mounted(true)
    const handler = terminal.init.linkHandler!
    handler.hover!(new MouseEvent('mousemove'), 'file:///C:/umgebung/src/foo.ts', range)
    await flushPromises()
    expect(document.querySelector('.link-tip')).toBeNull()
    handler.hover!(new MouseEvent('mousemove'), 'https://example.com/hilfe', range)
    await flushPromises()
    expect(document.querySelector('.link-tip')?.textContent?.trim()).toBe('https://example.com/hilfe')
    handler.leave!(new MouseEvent('mouseleave'), 'https://example.com/hilfe', range)
    wrapper.unmount()
  })

  it('öffnet Web-Links weiter über app.openExternal und fragt bei abweichendem Text', async () => {
    const { wrapper, api, terminal } = await mounted(true)
    terminal.lines = ['example.com/hilfe und Dokumentation']
    const handler = terminal.init.linkHandler!
    handler.activate(click, 'https://example.com/hilfe', { start: { x: 1, y: 1 }, end: { x: 17, y: 1 } })
    expect(api.app.openExternal).toHaveBeenCalledExactlyOnceWith({ url: 'https://example.com/hilfe' })
    handler.activate(click, 'https://evil.example.net/x', { start: { x: 23, y: 1 }, end: { x: 35, y: 1 } })
    await flushPromises()
    expect(api.app.openExternal).toHaveBeenCalledOnce()
    expect(document.body.textContent).toContain('https://evil.example.net/x')
    wrapper.unmount()
  })
})
