import type { WebContents } from 'electron'
import { beforeEach, expect, it, vi } from 'vitest'
import { app } from '../../../../../src/shared/contract/app'
import { fakeSystemHost } from '../../../fake-system-host'
import type { AppRouter } from '../../../../../src/main/ipc/sender'
import { routeApp } from '../../../../../src/main/ipc/routes/app'

const openExternal = fakeSystemHost().shell.openUrl
vi.mock('../../../../../src/main/window-registry', () => ({ windowRegistry: () => ({ environmentOf: vi.fn(), focusPage: vi.fn() }) }))
vi.mock('../../../../../src/main/language', () => ({ chosenLanguage: vi.fn() }))
vi.mock('../../../../../src/main/leave', () => ({ answerLeave: vi.fn() }))
vi.mock('../../../../../src/main/logger', () => ({ reportUiError: vi.fn() }))
vi.mock('../../../../../src/main/quit-question', () => ({ quitAnswerReceived: vi.fn() }))
vi.mock('../../../../../src/main/sidebar-collapsed', () => ({ setSidebarCollapsed: vi.fn(), sidebarCollapsed: vi.fn() }))
vi.mock('../../../../../src/main/sidebar-width', () => ({ setSidebarWidth: vi.fn(), sidebarWidth: vi.fn() }))
vi.mock('../../../../../src/main/sidebar-tabs', () => ({ setSidebarTab: vi.fn(), sidebarTabs: vi.fn() }))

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
  routeApp(router, {} as never, { showStartPage: vi.fn(), showMenu: vi.fn() })
  const open = listeners.get(app.openExternal.channel)!
  return (url, sender) => open({ url }, sender)
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useRealTimers()
})

it('öffnet http und https im Browser (A2)', () => {
  const open = openRoute()
  const sender = {} as WebContents
  open('http://example.com/a', sender)
  open('https://example.com/b', sender)
  expect(openExternal.mock.calls).toEqual([['http://example.com/a'], ['https://example.com/b']])
})

it('öffnet weder andere Schemas noch Adressen mit Zugangsdaten', () => {
  const open = openRoute()
  const sender = {} as WebContents
  for (const url of ['file:///C:/Windows/System32/calc.exe', 'javascript:alert(1)', 'ms-settings:privacy', 'https://user:geheim@example.com/', 'nur Text', '']) {
    open(url, sender)
  }
  expect(openExternal).not.toHaveBeenCalled()
})

it('verwirft den sechsten Link eines Fensters in zehn Sekunden, ein anderes Fenster zählt für sich (Nachlauf 01)', () => {
  vi.useFakeTimers({ now: 1_000_000 })
  const open = openRoute()
  const sender = {} as WebContents
  for (let index = 0; index < 6; index++) open(`https://example.com/${index}`, sender)
  expect(openExternal).toHaveBeenCalledTimes(5)
  open('https://example.com/anderes-fenster', {} as WebContents)
  expect(openExternal).toHaveBeenCalledTimes(6)
  vi.setSystemTime(1_010_000)
  open('https://example.com/spaeter', sender)
  expect(openExternal).toHaveBeenCalledTimes(7)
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
  routeApp(router, { status: vi.fn(), recheck: vi.fn() }, shell)

  const sender = {} as WebContents
  listeners.get(app.showMenu.channel)!({ x: 6, y: 35 }, sender)
  expect(shell.showMenu).toHaveBeenCalledExactlyOnceWith(sender, { x: 6, y: 35 })
})
