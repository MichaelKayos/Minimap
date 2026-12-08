import { beforeEach, expect, it, vi } from 'vitest'
import { clipboard } from '../../../../../src/shared/contract/clipboard'
import type { Page } from '../../../../../src/main/ports/page'
import { fakeSystemHost } from '../../../fake-system-host'
import type { AppRouter } from '../../../../../src/main/ipc/sender'
import { routeClipboard } from '../../../../../src/main/ipc/routes/clipboard'

const focused = vi.hoisted(() => ({ contents: undefined as unknown }))
const writeText = fakeSystemHost().clipboard.writeText

vi.mock('../../../../../src/main/windows', () => ({ focusedPage: () => focused.contents ?? null }))
vi.mock('../../../../../src/main/logger', () => ({ logError: vi.fn() }))

/** Die Nachricht „schreiben“, wie sie aus einem Fenster kommt. */
function writeRoute(): (text: string, sender: Page) => void {
  const listeners = new Map<string, (input: unknown, sender: Page) => void>()
  const router = {
    handle: () => ({ dispose() {} }),
    on: (entry: { channel: string }, listener: (input: unknown, sender: Page) => void) => {
      listeners.set(entry.channel, listener)
      return { dispose() {} }
    }
  } as unknown as AppRouter
  routeClipboard(router)
  const write = listeners.get(clipboard.writeText.channel)!
  return (text, sender) => write(text, sender)
}

beforeEach(() => {
  vi.clearAllMocks()
  focused.contents = undefined
})

it('schreibt nur aus dem Fenster mit Fokus in die Zwischenablage (Nachlauf 01)', () => {
  const active = { id: 1 } as Page
  const other = { id: 2 } as Page
  focused.contents = active
  const write = writeRoute()
  write('aus dem Hintergrund', other)
  expect(writeText).not.toHaveBeenCalled()
  write('aus dem Fenster vorn', active)
  expect(writeText).toHaveBeenCalledExactlyOnceWith('aus dem Fenster vorn')
})
