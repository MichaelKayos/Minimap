import type { WebContents } from 'electron'
import { expect, it, vi } from 'vitest'
import { app } from '../../../shared/contract/app'
import type { AppRouter } from '../sender'
import { routeApp } from './app'

const showAppMenu = vi.hoisted(() => vi.fn())
vi.mock('../../title-bar', () => ({ showAppMenu }))
vi.mock('../../windows', () => ({ environmentOf: vi.fn(), focusWindowOf: vi.fn(), showStartWindow: vi.fn() }))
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
  routeApp(router, { id: 'win32' }, { status: vi.fn(), recheck: vi.fn() })

  const sender = {} as WebContents
  listeners.get(app.showMenu.channel)!({ x: 6, y: 35 }, sender)
  expect(showAppMenu).toHaveBeenCalledExactlyOnceWith('win32', sender, { x: 6, y: 35 })
})
