import type { WebContents } from 'electron'
import { expect, it, vi } from 'vitest'
import { app } from '../../../shared/contract/app'
import type { AppRouter } from '../sender'
import { routeApp } from './app'

const showAppMenu = vi.hoisted(() => vi.fn())
vi.mock('../../title-bar', () => ({ showAppMenu }))
vi.mock('../../windows', () => ({ environmentOf: vi.fn(), focusWindowOf: vi.fn(), showStartWindow: vi.fn() }))
vi.mock('../../claude-check', () => ({ checkClaude: vi.fn() }))
vi.mock('../../language', () => ({ chosenLanguage: vi.fn() }))
vi.mock('../../leave', () => ({ answerLeave: vi.fn() }))
vi.mock('../../logger', () => ({ reportUiError: vi.fn() }))
vi.mock('../../quit-question', () => ({ quitAnswerReceived: vi.fn() }))
vi.mock('../../sidebar-collapsed', () => ({ setSidebarCollapsed: vi.fn(), sidebarCollapsed: vi.fn() }))
vi.mock('../../sidebar-width', () => ({ setSidebarWidth: vi.fn(), sidebarWidth: vi.fn() }))

it('„Menü“ aus der Titelzeile öffnet das App-Menü am Fenster, das fragt (app-rahmen/28)', () => {
  const listeners = new Map<string, (input: unknown, sender: WebContents) => void>()
  const router = {
    handle: () => ({ dispose() {} }),
    on: (entry: { channel: string }, listener: (input: unknown, sender: WebContents) => void) => {
      listeners.set(entry.channel, listener)
      return { dispose() {} }
    }
  } as unknown as AppRouter
  const platform = { id: 'win32' as const, findClaude: vi.fn(), claudeInstallCommand: vi.fn() }
  routeApp(router, platform as never, { probeList: vi.fn(), probeAttach: vi.fn() } as never)

  const sender = {} as WebContents
  listeners.get(app.showMenu.channel)!({ x: 6, y: 35 }, sender)
  expect(showAppMenu).toHaveBeenCalledExactlyOnceWith('win32', sender, { x: 6, y: 35 })
})
