/**
 * Der Haupt-Teil der Canvas (erweiterungen/08): Er steht in `mainPlugins`, baut ihren Dienst (die Canvas je Fenster)
 * selbst aus Teilen des Kerns und meldet den Bereich `canvas` an; der Zusammenbau kennt die Canvas nicht mehr.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mainPlugins } from '@src/main/ipc/plugins'
import { canvasMain } from '@src/main/ipc/plugins/canvas'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { absolutePath, entryPath } from '@src/shared/brands'
import { canvas } from '@src/shared/contract/canvas'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const scopes = createConnectionScopes(vi.fn())
afterEach(() => scopes.dispose())

function setUp() {
  const files = { update: vi.fn(async () => ({ version: 'neu' })) }
  const environment = { path: absolutePath('/projekte/demo'), name: 'demo' }
  const parts = {
    files: files as never,
    images: { forPage: vi.fn() } as never,
    registry: { environmentOf: () => environment },
    scopes,
    log: { error: vi.fn() }
  }
  const own = { scope: { own: vi.fn(<T>(resource: T) => resource) } }
  const provided = canvasMain.provides!(parts, {} as never, own.scope as never)
  const route = routeHarness((router) => canvasMain.routes(router, parts, { provided, used: {} as never }))
  return { files, route }
}

describe('Haupt-Teil der Canvas (erweiterungen/08)', () => {
  it('steht in der Liste der Haupt-Teile, an der Stelle der Daten', () => {
    expect(mainPlugins.map(({ plugin }) => plugin.id)).toContain('canvas')
  })

  it('meldet den Bereich unter den alten Kanälen an: Speichern geht an die Dateien der Umgebung', async () => {
    const { files, route } = setUp()
    const answer = await route.call(
      canvas.save,
      { path: entryPath('board.canvas'), baseHash: 'alt', text: '{}', create: false },
      fakePage(1)
    )
    expect(answer).toEqual({ kind: 'saved', hash: 'neu' })
    expect(files.update).toHaveBeenCalledWith('/projekte/demo', 'board.canvas', expect.any(Function), {
      expect: { version: 'alt' },
      create: false,
      maxBytes: expect.any(Number)
    })
  })
})
