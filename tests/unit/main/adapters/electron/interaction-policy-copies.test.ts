// Ticket 10: Freigegebene Dateikopien liefert das eigene Schema nur dem Gast, für den sie kopiert wurden.
import { describe, expect, it, vi } from 'vitest'
import { copyResponse } from '@src/main/adapters/electron/interaction-policy'
import type { GuestCopies } from '@src/main/ports/interaction-packages'
import { PACKAGE_CSP } from '@src/shared/interactions/guest-package'

const png = new Uint8Array([137, 80, 78, 71])

function fakeCopies(): GuestCopies & { read: ReturnType<typeof vi.fn> } {
  return {
    of: (instance) => (instance === 'g1' ? { root: '/kopien/g1', types: new Map([['bild', 'image/png']]) } : undefined),
    shared: () => undefined,
    read: vi.fn(async () => png),
    released: vi.fn()
  }
}

describe('Dateikopien über das eigene Schema', () => {
  it('liefert die Kopie des eigenen Gastes mit ihrem Typ und der CSP', async () => {
    const copies = fakeCopies()
    const response = await copyResponse(copies, 'g1', 'minimap-interaction://files/bild')
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/png')
    expect(response.headers.get('content-security-policy')).toBe(PACKAGE_CSP)
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(png)
    expect(copies.read).toHaveBeenCalledWith('/kopien/g1', 'bild', 4 * 1024 * 1024)
  })

  it.each([
    ['ein anderer Gast', 'g2', 'minimap-interaction://files/bild'],
    ['eine nicht freigegebene Datei', 'g1', 'minimap-interaction://files/plan'],
    ['eine fremde Adresse', 'g1', 'minimap-interaction://package/bild']
  ])('antwortet 404 ohne zu lesen: %s', async (_name, instance, url) => {
    const copies = fakeCopies()
    expect((await copyResponse(copies, instance, url)).status).toBe(404)
    expect(copies.read).not.toHaveBeenCalled()
  })

  it('ohne Kopien in diesem Build 404', async () => {
    expect((await copyResponse(undefined, 'g1', 'minimap-interaction://files/bild')).status).toBe(404)
  })
})
