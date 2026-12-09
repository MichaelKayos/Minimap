import type { WebContents } from 'electron'
import { beforeEach, expect, it, vi } from 'vitest'
import { app } from '../../../../../src/shared/contract/app'
import { fakeSystemHost } from '../../../fake-system-host'
import type { AppRouter } from '../../../../../src/main/ipc/sender'
import { createWindowScopes } from '../../../../../src/main/page/window-scope'
import { routeApp, type AppRouteDependencies } from '../../../../../src/main/ipc/routes/app'

const host = fakeSystemHost()
const openExternal = host.shell.openUrl
vi.mock('../../../../../src/main/quit/leave', () => ({ answerLeave: vi.fn() }))
vi.mock('../../../../../src/main/quit/quit-question', () => ({ quitAnswerReceived: vi.fn() }))

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createWindowScopes(vi.fn())

/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn(), uiError: vi.fn() }

/** Was der Zusammenbau den Routen gibt; hier zählen nur Links und Menü. */
const dependencies = (windows: AppRouteDependencies['windows']): AppRouteDependencies => ({
  claude: { status: vi.fn(), recheck: vi.fn() },
  windows,
  registry: { environmentOf: vi.fn(), focusPage: vi.fn() },
  scopes,
  shell: host.shell,
  language: { chosenLanguage: vi.fn() },
  sidebarWidth: { sidebarWidth: vi.fn(), setSidebarWidth: vi.fn() },
  sidebarCollapsed: { sidebarCollapsed: vi.fn(), setSidebarCollapsed: vi.fn() },
  sidebarTabs: { sidebarTabs: vi.fn(), setSidebarTab: vi.fn() },
  layouts: { remembered: vi.fn(), writer: vi.fn() },
  files: { kind: vi.fn() },
  log,
  startReport: { rendered: vi.fn() }
})

let lastId = 0
/** Eine Seite; `id` nur, wenn der Test dieselbe Seite als anderes Objekt braucht. */
const page = (id = ++lastId) => ({ id, isDestroyed: () => false }) as unknown as WebContents

/** Die Nachricht „Link öffnen“, wie sie aus einem Fenster kommt. */
function openRoute(): (url: string, sender: WebContents) => void {
  const listeners = new Map<string, (input: unknown, sender: WebContents) => void>()
  const router = {
    handle: () => ({ dispose() {} }),
    on: (entry: { channel: string }, listener: (input: unknown, sender: WebContents) => void) => {
      listeners.set(entry.channel, listener)
      return { dispose() {} }
    }
  } as unknown as AppRouter
  routeApp(router, dependencies({ showStartPage: vi.fn(), showMenu: vi.fn() }))
  const open = listeners.get(app.openExternal.channel)!
  return (url, sender) => open({ url }, sender)
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useRealTimers()
})

it('öffnet http und https im Browser (A2)', () => {
  const open = openRoute()
  const sender = page()
  open('http://example.com/a', sender)
  open('https://example.com/b', sender)
  expect(openExternal.mock.calls).toEqual([['http://example.com/a'], ['https://example.com/b']])
})

it('öffnet weder andere Schemas noch Adressen mit Zugangsdaten', () => {
  const open = openRoute()
  const sender = page()
  for (const url of [
    'file:///C:/Windows/System32/calc.exe',
    'javascript:alert(1)',
    'ms-settings:privacy',
    'https://user:geheim@example.com/',
    'nur Text',
    ''
  ]) {
    open(url, sender)
  }
  expect(openExternal).not.toHaveBeenCalled()
})

it('verwirft den sechsten Link eines Fensters in zehn Sekunden, ein anderes Fenster zählt für sich (Nachlauf 01)', () => {
  vi.useFakeTimers({ now: 1_000_000 })
  const open = openRoute()
  const sender = page()
  for (let index = 0; index < 6; index++) open(`https://example.com/${index}`, sender)
  expect(openExternal).toHaveBeenCalledTimes(5)
  open('https://example.com/anderes-fenster', page())
  expect(openExternal).toHaveBeenCalledTimes(6)
  vi.setSystemTime(1_010_000)
  open('https://example.com/spaeter', sender)
  expect(openExternal).toHaveBeenCalledTimes(7)
})

it('zählt Links nach der id der Seite, nicht nach dem Objekt', () => {
  const open = openRoute()
  const sender = page(900)
  for (let index = 0; index < 5; index++) open(`https://example.com/${index}`, sender)
  open('https://example.com/als-anderes-objekt', page(900))
  expect(openExternal).toHaveBeenCalledTimes(5)
})

it('„Menü“ aus der Titelzeile öffnet das App-Menü am Fenster, das fragt (app-rahmen/28)', () => {
  const listeners = new Map<string, (input: unknown, sender: WebContents) => void>()
  const router = {
    handle: () => ({ dispose() {} }),
    on: (entry: { channel: string }, listener: (input: unknown, sender: WebContents) => void) => {
      listeners.set(entry.channel, listener)
      return { dispose() {} }
    }
  } as unknown as AppRouter
  const shell = { showStartPage: vi.fn(), showMenu: vi.fn() }
  routeApp(router, dependencies(shell))

  const sender = page()
  listeners.get(app.showMenu.channel)!({ x: 6, y: 35 }, sender)
  expect(shell.showMenu).toHaveBeenCalledExactlyOnceWith(sender, { x: 6, y: 35 })
})
