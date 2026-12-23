import { jsonSettings } from '@src/main/adapters/app-data/settings'
/**
 * Der Haupt-Teil der Canvas (erweiterungen/08): Er steht in `mainPlugins`, baut ihren Dienst (die Canvas je Fenster)
 * selbst aus Teilen des Kerns und meldet den Bereich `canvas` an; der Zusammenbau kennt die Canvas nicht mehr.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTraceStore } from '@src/main/diagnostics/trace-store'
import { testGitMain } from './test-git-main'
import { mainPlugins } from '@src/main/ipc/plugins'
import { canvasMain } from '@src/main/ipc/plugins/canvas'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createSettings } from '@src/main/settings'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { absolutePath, entryPath } from '@src/shared/brands'
import { canvas } from '@src/shared/contract/canvas'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { expectEvent, expectNoEvent, recordingEvents } from '@tests/fakes/event-sink'
import { routeHarness } from '@tests/support/route-harness'
import { startSwitched } from '@tests/support/switched-plugins'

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
  // Über den Schalter wie im Zusammenbau: Die erste Anfrage startet sie, ihre Routen gehen über den aufzeichnenden Router.
  const route = routeHarness((router) => void startSwitched([canvasMain], router, parts, parts.log))
  return { files, route }
}

describe('Haupt-Teil der Canvas (erweiterungen/08)', () => {
  it('steht in der Liste der Haupt-Teile, an der Stelle der Daten', () => {
    expect(mainPlugins(createTraceStore().ports, testGitMain()).map(({ plugin }) => plugin.id)).toContain('canvas')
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

/** Mit dem Schalter der Liste und dem Ersatz des Sinks, wie im Zusammenbau (architecture/127). */
function switched(update: () => Promise<unknown>) {
  const read = { text: '{"nodes":[]}', version: 'fremd' }
  const files = { update: vi.fn(update), readText: vi.fn(async () => read) }
  const environment = { path: absolutePath('/projekte/demo'), name: 'demo' }
  const log = { error: vi.fn(), info: vi.fn() }
  const parts = {
    files: files as never,
    images: { forPage: vi.fn() } as never,
    registry: { environmentOf: () => environment },
    scopes,
    log
  }
  const events = recordingEvents()
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  const route = routeHarness((router) => switchMainPlugins([canvasMain], router, parts, log, { settings, events }))
  const save = () =>
    route.call(canvas.save, { path: entryPath('pläne/board.canvas'), baseHash: 'alt', text: '{}' }, fakePage(1))
  return { events, settings, save }
}

describe('Ereignis canvas.saved (architecture/127)', () => {
  it('kommt, wenn das Speichern der App die Datei schrieb, mit Umgebung und Pfad', async () => {
    const { events, save } = switched(async () => ({ version: 'neu' }))
    expect(events.events).toEqual([])
    await save()
    expectEvent(events, 'canvas.saved', { environment: '/projekte/demo', canvas: 'pläne/board.canvas' })
    expect(events.names()).toEqual(['canvas.saved'])
  })

  it('kommt nicht, wenn die Datei inzwischen anders war oder das Schreiben scheiterte', async () => {
    const changed = switched(async () => ({ reason: 'changed' }))
    expect(await changed.save()).toMatchObject({ kind: 'changed' })
    expectNoEvent(changed.events, 'canvas.saved')
    const failed = switched(async () => ({ reason: 'failed' }))
    expect(await failed.save()).toMatchObject({ kind: 'failed' })
    expectNoEvent(failed.events, 'canvas.saved')
  })

  it('abgeschaltet meldet sie nichts, wieder eingeschaltet wieder', async () => {
    const { events, settings, save } = switched(async () => ({ version: 'neu' }))
    settings.set('pluginSwitches', { canvas: 'off' })
    await expect(save()).rejects.toThrow()
    expectNoEvent(events, 'canvas.saved')
    settings.set('pluginSwitches', { canvas: 'on' })
    await save()
    expect(events.names()).toEqual(['canvas.saved'])
  })
})
