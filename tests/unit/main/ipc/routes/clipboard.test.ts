import { beforeEach, expect, it, vi } from 'vitest'
import { clipboard } from '@src/shared/contract/clipboard'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakeSystemHost } from '../../../fake-system-host'
import { routeClipboard } from '@src/main/ipc/routes/clipboard'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

const focused = { contents: undefined as unknown }
const host = fakeSystemHost()
const writeText = host.clipboard.writeText

/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }

/** Die Anfrage „schreiben“, wie sie aus einem Fenster kommt. */
function writeRoute(): (text: string, sender: Page) => Promise<{ ok: boolean }> {
  const route = routeHarness<Page>((router) =>
    routeClipboard(router, host.clipboard, { focusedPage: () => (focused.contents ?? null) as Page | null }, log)
  )
  return (text, sender) => route.call(clipboard.writeText, text, sender)
}

beforeEach(() => {
  vi.clearAllMocks()
  focused.contents = undefined
})

it('schreibt nur aus dem Fenster mit Fokus in die Zwischenablage und meldet das Ergebnis (Nachlauf 01)', async () => {
  const active = fakePage(1)
  const other = fakePage(2)
  focused.contents = active
  const write = writeRoute()
  expect(await write('aus dem Hintergrund', other)).toEqual({ ok: false })
  expect(writeText).not.toHaveBeenCalled()
  expect(await write('aus dem Fenster vorn', active)).toEqual({ ok: true })
  expect(writeText).toHaveBeenCalledExactlyOnceWith('aus dem Fenster vorn')
})

it('meldet ok: false, wenn das System das Schreiben ablehnt', async () => {
  focused.contents = fakePage(1)
  writeText.mockRejectedValueOnce(new Error('gesperrt'))
  expect(await writeRoute()('x', fakePage(1))).toEqual({ ok: false })
  expect(log.error).toHaveBeenCalledWith('In die Zwischenablage schreiben', expect.any(Error))
})

it('kopiert nur PNG-Daten aus dem aktiven Fenster und meldet Schreibfehler', async () => {
  const active = fakePage(1)
  const other = fakePage(2)
  focused.contents = active
  const route = routeHarness<Page>((router) =>
    routeClipboard(router, host.clipboard, { focusedPage: () => active }, log)
  )
  const image = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
  expect(await route.call(clipboard.writeImage, image, other)).toEqual({ ok: false })
  expect(host.clipboard.writeImage).not.toHaveBeenCalled()
  expect(await route.call(clipboard.writeImage, image, active)).toEqual({ ok: true })
  expect(host.clipboard.writeImage).toHaveBeenCalledExactlyOnceWith(image)
  host.clipboard.writeImage.mockRejectedValueOnce(new Error())
  expect(await route.call(clipboard.writeImage, image, active)).toEqual({ ok: false })
})
