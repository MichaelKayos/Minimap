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
import { sid } from '@tests/fakes/session-id'

/** xterm.js zeichnet in happy-dom nicht; das Fake merkt sich, was ins Terminal geschrieben wird. */
const xterm = vi.hoisted(() => ({ instances: [] as { written: string[] }[] }))

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80
    rows = 24
    options: { cursorBlink?: boolean } = {}
    written: string[] = []
    buffer = { active: { length: 0, getLine: () => undefined } }
    constructor() {
      xterm.instances.push(this)
    }
    loadAddon(): void {}
    open(): void {}
    write(data: string, done?: () => void): void {
      if (data) this.written.push(data)
      done?.()
    }
    focus(): void {}
    blur(): void {}
    dispose(): void {}
    paste(): void {}
    hasSelection(): boolean {
      return false
    }
    attachCustomKeyEventHandler(): void {}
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
    expect(api.terminal.detach).toHaveBeenCalledExactlyOnceWith({ sessionId: 'a' })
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
    expect(api.terminal.detach).toHaveBeenCalledExactlyOnceWith({ sessionId: 'a', movedTo: 'b' })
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
