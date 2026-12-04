import type { WebContents } from 'electron'
import { beforeEach, expect, it, vi } from 'vitest'
import { clipboard } from '../../../shared/contract/clipboard'
import type { AppRouter } from '../sender'
import { routeClipboard } from './clipboard'

const focused = vi.hoisted(() => ({ contents: undefined as unknown }))
const writeText = vi.hoisted(() => vi.fn(() => Promise.resolve()))

vi.mock('electron', () => ({
  BrowserWindow: { getFocusedWindow: () => (focused.contents ? { webContents: focused.contents } : null) },
  clipboard: { writeText, readText: () => 'gelesen' }
}))
vi.mock('../../clipboard-paste', () => ({ readPaste: vi.fn() }))
vi.mock('../../logger', () => ({ logError: vi.fn() }))

/** Die Nachricht „schreiben“, wie sie aus einem Fenster kommt. */
function writeRoute(): (text: string, sender: WebContents) => void {
  const listeners = new Map<string, (input: unknown, sender: WebContents) => void>()
  const router = {
    handle: () => ({ dispose() {} }),
    on: (entry: { channel: string }, listener: (input: unknown, sender: WebContents) => void) => {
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
  const active = {} as WebContents
  const other = {} as WebContents
  focused.contents = active
  const write = writeRoute()
  write('aus dem Hintergrund', other)
  expect(writeText).not.toHaveBeenCalled()
  write('aus dem Fenster vorn', active)
  expect(writeText).toHaveBeenCalledExactlyOnceWith('aus dem Fenster vorn')
})
