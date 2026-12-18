/**
 * Der Erweiterungs-Host im Zusammenbau (erweiterungen/12): Neustart mit oder ohne Erweiterungen erst als Schritt beim
 * Beenden (Q23), Verbindungen erst nach `start`, und ohne Adapter startet keiner.
 */
import { describe, expect, it, vi } from 'vitest'
import { extensionHostParts, type ExtensionHostAppParts } from '@src/main/app/extension-host-parts'
import type { AppRouter } from '@src/main/ipc/sender'
import { createExtensionDevelopment } from '@src/main/ipc/plugins/extension-development'
import { absolutePath, eventIdOf } from '@src/shared/brands'
import { fakeConnection } from '@tests/fakes/connection'
import { userExtensions } from '@src/shared/contract/user-extensions'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeLocalToolHost } from '@tests/fakes/local-tool-host'
import { recordingEvents } from '@tests/fakes/event-sink'
import { emptyToolServer } from '@tests/fakes/mcp-endpoint'

/** Der Ordner der einen Erweiterung im Repo `/projekt` (erweiterungen/13). */
const zaehler = absolutePath('/projekt/.minimap/extensions/zaehler')

function built(withParts = true) {
  const mount = vi.fn(() => ({ dispose: vi.fn() }))
  const httpServer = vi.fn(() => emptyToolServer('minimap-extensions'))
  const serve = vi.fn(() => ({ dispose: vi.fn() }))
  const start = vi.fn(() => ({ dispose: vi.fn(), onExit: vi.fn() }))
  const relaunch = vi.fn()
  const quit = vi.fn()
  const tools = fakeLocalToolHost()
  const parts: ExtensionHostAppParts = {
    ipc: { start, onConnection: vi.fn() } as unknown as ExtensionHostAppParts['ipc'],
    safeMode: false,
    relaunch,
    tools: () => tools,
    httpServer
  }
  const main = { key: 'zaehler', id: 'zaehler', manifest: {} as never, code: '' }
  const appData = memoryAppData().appData
  const development = createExtensionDevelopment({
    data: appData,
    files: {
      readText: async (at, entry) =>
        at === zaehler && entry === 'extension.json' ? { text: '{}', version: 'v1' } : { reason: 'missing' as const }
    },
    userFolder: absolutePath('/daten/extensions'),
    platform: 'posix'
  })
  const broadcast = vi.fn()
  const listed = [{ id: 'zaehler', place: 'folder' as const, state: { kind: 'ready' as const } }]
  const userExtensions = {
    list: vi.fn(async () => listed),
    mainParts: vi.fn(async () => [main]),
    readyManifests: () => [],
    release: vi.fn(),
    environmentOf: () => undefined,
    development
  }
  let slow: Parameters<Parameters<typeof extensionHostParts>[0]['liveEvents']['onSlowConsumer']>[0] = () => {}
  const made = extensionHostParts({
    parts: withParts ? parts : undefined,
    router: { serve } as unknown as AppRouter,
    appFiles: {
      info: () => ({ version: '0.1.0' }) as never,
      file: (...parts: string[]) => absolutePath(`/daten/${parts.join('/')}`),
      bundled: (...parts: string[]) => `/app/${parts.join('/')}`
    },
    appData,
    platform: { id: 'linux' },
    language: { chosenLanguage: () => 'de' },
    scopes: { endScopeOf: vi.fn() },
    userExtensions,
    settings: { get: () => [] as never, onSet: () => () => {} },
    liveEvents: {
      onSlowConsumer: (listener) => {
        slow = listener
        return () => {}
      }
    },
    broadcast,
    events: recordingEvents(),
    log: { error: vi.fn(), info: vi.fn() },
    quit: () => ({ request: quit }),
    mcpEndpoint: { mount },
    registry: { environmentPages: () => [] }
  })
  return {
    made,
    serve,
    start,
    relaunch,
    quit,
    tools,
    development,
    broadcast,
    userExtensions,
    mount,
    httpServer,
    slow: () => slow
  }
}

describe('Server „extensions“ am MCP-Endpunkt im Zusammenbau (mcp-server/04)', () => {
  it('kommt aus den Teilen der App und hängt unter /mcp/extensions, mit der Vorlage aus dem Paket', () => {
    const { mount, httpServer } = built()
    expect(httpServer).toHaveBeenCalledWith(
      expect.objectContaining({ template: '/app/packages/extension-api/template', platform: 'posix' })
    )
    expect(mount).toHaveBeenCalledWith('extensions', expect.objectContaining({ name: 'minimap-extensions' }))
  })

  it('ohne Teile der App hängt nichts am Endpunkt', () => {
    const { mount } = built(false)
    expect(mount).not.toHaveBeenCalled()
  })
})

describe('Erweiterungs-Host im Zusammenbau (erweiterungen/12)', () => {
  it('nimmt Verbindungen erst nach start an, mit demselben Build, und startet den Host', async () => {
    const { made, serve, start } = built()
    expect(serve).not.toHaveBeenCalled()
    made.start()
    expect(serve).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ build: '0.1.0' }))
    await vi.waitFor(() => expect(start).toHaveBeenCalledWith('0.1.0'))
  })

  it('neu starten heißt beenden über den Ablauf; der neue Start kommt erst als Schritt beim Beenden', async () => {
    const { made, relaunch, quit } = built()
    await made.shutdown()
    expect(relaunch).not.toHaveBeenCalled()
    made.host.restart(true)
    expect(quit).toHaveBeenCalledTimes(1)
    expect(relaunch).not.toHaveBeenCalled()
    await made.shutdown()
    expect(relaunch).toHaveBeenCalledWith(true)
  })

  it('bricht die Rückfrage das Beenden ab, ist der Neustart nicht mehr vorgemerkt', async () => {
    const { made, relaunch, quit } = built()
    made.host.restart(true)
    const [cancelled] = quit.mock.calls[0] as unknown as [() => void]
    cancelled()
    await made.shutdown()
    expect(relaunch).not.toHaveBeenCalled()
  })

  it('schließt das letzte Fenster einer Umgebung, vergisst der Lader den Ordner und der Host gleicht ab', async () => {
    const { made, start, userExtensions } = built()
    made.start()
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1))
    userExtensions.mainParts.mockResolvedValue([])
    made.closed(absolutePath('/projekt'))
    expect(userExtensions.release).toHaveBeenCalledWith('/projekt')
    await vi.waitFor(() => expect(start.mock.results[0]?.value.dispose).toHaveBeenCalled())
  })

  it('trennt der Kern den Host wegen slow-consumer, bekommt der nächste den Cursor (ADR 0027)', () => {
    const { made, slow } = built()
    slow()(fakeConnection('lokal', 'local'), eventIdOf('q', 3))
    expect(made.host.cursor()).toBeUndefined()
    slow()(fakeConnection('host', 'extension-host'), eventIdOf('q', 4))
    expect(made.host.cursor()).toBe('q:4')
  })

  it('ohne Adapter startet nie ein Host', async () => {
    const { made, serve, start } = built(false)
    made.start()
    await made.host.refresh()
    expect(serve).not.toHaveBeenCalled()
    expect(start).not.toHaveBeenCalled()
  })

  it('gibt den Werkzeugen „extensions“ Pipe und Dateien unter den Nutzerdaten (erweiterungen/17)', async () => {
    const { made, tools } = built()
    const started = await made.routes.extensionTools.start(absolutePath('/projekt'), { id: 'zaehler', place: 'folder' })
    expect(started?.config).toMatch(/^\/daten\/studio-tool\/ext-/)
    expect([...tools.configs.values()].join()).toContain('/projekt/.minimap/extensions/zaehler')
  })

  it('Neuladen über die Werkzeuge gilt im Entwicklungsordner des Entwicklermodus; die Fenster erfahren es (erweiterungen/13)', async () => {
    const { made, tools, development, broadcast } = built()
    await made.routes.extensionTools.start(absolutePath('/projekt'), { id: 'zaehler', place: 'folder' })
    const grant = [...tools.configs.entries()].find(([key]) => key.endsWith('-grant'))?.[1] ?? '{}'
    const { token } = JSON.parse(grant) as { token: string }
    const reload = () => tools.connect().send({ token, op: 'reload' })
    expect(await reload()).toEqual({ reason: 'not-development-folder' })
    // Der Ordner des Repos ist kein Entwicklungsordner, nur der Ordner der einen Erweiterung.
    expect(await development.choose('/projekt')).toEqual({ reason: 'not-extension-folder' })
    expect(await development.choose(zaehler)).toEqual({ folder: zaehler })
    expect(await reload()).toEqual({ reason: 'not-development-folder' })
    development.setOn(true)
    expect(await reload()).toMatchObject({ ok: true, result: { id: 'zaehler' } })
    expect(broadcast).toHaveBeenCalledWith(userExtensions.reloaded, { id: 'zaehler' })
  })

  it('ohne Adapter bekommt keine Session die Werkzeuge', async () => {
    const { made } = built(false)
    expect(
      await made.routes.extensionTools.start(absolutePath('/projekt'), { id: 'zaehler', place: 'folder' })
    ).toBeUndefined()
  })
})
