import { beforeEach, expect, it, vi } from 'vitest'
import { clipboard } from '../../../../../src/shared/contract/clipboard'
import type { Page } from '../../../../../src/main/ports/page'
import { fakeSystemHost } from '../../../fake-system-host'
import type { AppRouter } from '../../../../../src/main/ipc/sender'
import { routeClipboard } from '../../../../../src/main/ipc/routes/clipboard'

const focused = vi.hoisted(() => ({ contents: undefined as unknown }))
const writeText = fakeSystemHost().clipboard.writeText

vi.mock('../../../../../src/main/window-registry', () => ({ windowRegistry: () => ({ focusedPage: () => focused.contents ?? null }) }))
vi.mock('../../../../../src/main/logger', () => ({ logError: vi.fn() }))

/** Die Anfrage „schreiben“, wie sie aus einem Fenster kommt. */
function writeRoute(): (text: string, sender: Page) => Promise<{ ok: boolean }> {
  const handlers = new Map<string, (input: unknown, sender: Page) => unknown>()
  const router = {
    handle: (entry: { channel: string }, handler: (input: unknown, sender: Page) => unknown) => {
      handlers.set(entry.channel, handler)
      return { dispose() {} }
    },
    on: () => ({ dispose() {} })
  } as unknown as AppRouter
  routeClipboard(router)
  const write = handlers.get(clipboard.writeText.channel)!
  return async (text, sender) => (await write(text, sender)) as { ok: boolean }
}

beforeEach(() => {
  vi.clearAllMocks()
  focused.contents = undefined
})

it('schreibt nur aus dem Fenster mit Fokus in die Zwischenablage und meldet das Ergebnis (Nachlauf 01)', async () => {
  const active = { id: 1 } as Page
  const other = { id: 2 } as Page
  focused.contents = active
  const write = writeRoute()
  expect(await write('aus dem Hintergrund', other)).toEqual({ ok: false })
  expect(writeText).not.toHaveBeenCalled()
  expect(await write('aus dem Fenster vorn', active)).toEqual({ ok: true })
  expect(writeText).toHaveBeenCalledExactlyOnceWith('aus dem Fenster vorn')
})

it('meldet ok: false, wenn das System das Schreiben ablehnt', async () => {
  focused.contents = { id: 1 }
  writeText.mockRejectedValueOnce(new Error('gesperrt'))
  expect(await writeRoute()('x', { id: 1 } as Page)).toEqual({ ok: false })
})
