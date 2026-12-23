/**
 * Der Erweiterungs-Host im Zusammenbau (erweiterungen/12): Neustart mit oder ohne Erweiterungen erst als Schritt beim
 * Beenden (Q23), Verbindungen erst nach `start`, und ohne Adapter startet keiner.
 */
import { describe, expect, it, vi } from 'vitest'
import { extensionHostParts, type ExtensionHostAppParts } from '@src/main/app/extension-host-parts'
import type { AppRouter } from '@src/main/ipc/sender'
import { createCapabilities, type Capabilities } from '@src/main/ipc/plugins/capabilities'
import { absolutePath, eventIdOf } from '@src/shared/brands'
import { fakeConnection } from '@tests/fakes/connection'
import { readManifest } from '@src/shared/extension-api/manifest'
import { probeManifest } from '@tests/support/user-probe'
import { expectEvent, recordingEvents } from '@tests/fakes/event-sink'
import { localEvents } from '@src/main/page/local-events'
import type { SettingKey } from '@src/shared/settings'
import { emptyToolServer } from '@tests/fakes/mcp-endpoint'
import { switchesOff } from '@tests/support/switched-plugins'

/** Der Ordner der einen Erweiterung im Repo `/projekt` (erweiterungen/13). */
const zaehler = absolutePath('/projekt/.minimap/extensions/zaehler')

/** `capabilities` und `offers`: das Register und die Fähigkeiten der Probe `zaehler` (erweiterungen/35). */
function built(
  withParts = true,
  open: readonly string[] = [],
  { capabilities, offers = [] }: { capabilities?: Capabilities; offers?: string[] } = {}
) {
  const mount = vi.fn(() => ({ dispose: vi.fn() }))
  const httpServer = vi.fn(() => emptyToolServer('minimap-extensions'))
  const serve = vi.fn(() => ({ dispose: vi.fn() }))
  const start = vi.fn(() => ({ dispose: vi.fn(), onExit: vi.fn() }))
  const relaunch = vi.fn()
  const quit = vi.fn()
  const parts: ExtensionHostAppParts = {
    ipc: { start, onConnection: vi.fn() } as unknown as ExtensionHostAppParts['ipc'],
    safeMode: false,
    relaunch,
    httpServer
  }
  const read = readManifest(
    probeManifest('zaehler', offers.length > 0 ? { main: 'main.js', capabilities: offers } : {})
  )
  if ('reason' in read) throw new Error('manifest')
  const main = { key: 'zaehler', id: 'zaehler', manifest: read.manifest, code: '' }
  /** Der gewählte Entwicklungsordner, wie ihn die Erweiterungs-Entwicklung als `folder` meldet (Probe, erweiterungen/32). */
  const development = { chosen: undefined as ReturnType<typeof absolutePath> | undefined }

  const events = recordingEvents()
  const local = localEvents(vi.fn())
  // Wie im Sink: Was veröffentlicht wird, erreicht danach die Abonnenten im Hauptprozess (architecture/135).
  const publish: typeof events.publish = (name, payload) => {
    const before = events.events.length
    events.publish(name, payload)
    for (const event of events.events.slice(before)) local.deliver(event)
  }
  const switchList = { off: [] as string[], listeners: new Set<(key: SettingKey) => void>() }
  const listed = [{ id: 'zaehler', place: 'folder' as const, state: { kind: 'ready' as const } }]
  const userExtensions = {
    list: vi.fn(async () => listed),
    mainParts: vi.fn(async () => [main]),
    readyManifests: vi.fn((): (typeof read.manifest)[] => []),
    // Das Menü der Nutzer-Befehle (erweiterungen/28) liest sie; hier ohne Einträge.
    shownManifests: () => [],
    onChanged: () => () => undefined,
    release: vi.fn(),
    // Aus einem Ordner nur `<id>.f1`, aus dem Ordner `/projekt`.
    environmentOf: (key: string) => (key.endsWith('.f1') ? absolutePath('/projekt') : undefined),
    keyOf: (id: string) => id,
    exemptionChanged: vi.fn()
  }
  // Das Register der Fähigkeiten: ohne Vorgabe des Tests mit der Erweiterungs-Entwicklung als Kern (erweiterungen/32).
  const register = capabilities ?? createCapabilities(() => ['extension-development'])
  let slow: Parameters<Parameters<typeof extensionHostParts>[0]['liveEvents']['onSlowConsumer']>[0] = () => {}
  const made = extensionHostParts({
    parts: withParts ? parts : undefined,
    capabilities: register,
    router: { serve } as unknown as AppRouter,
    appFiles: {
      info: () => ({ version: '0.1.0' }) as never,
      file: (...parts: string[]) => absolutePath(`/daten/${parts.join('/')}`),
      bundled: (...parts: string[]) => `/app/${parts.join('/')}`
    },
    platform: { id: 'linux' },
    language: { chosenLanguage: () => 'de' },
    scopes: { endScopeOf: vi.fn() },
    registry: { environmentPages: () => open.map((path) => ({ environment: { path } })) as never },
    userExtensions,
    settings: {
      get: ((key: string) => (key === 'pluginSwitches' ? switchesOff(switchList.off) : [])) as never,
      onSet: (listener) => {
        switchList.listeners.add(listener)
        return () => void switchList.listeners.delete(listener)
      }
    },
    liveEvents: {
      onSlowConsumer: (listener) => {
        slow = listener
        return () => {}
      }
    },
    events: { publish },
    broadcast: vi.fn(),
    localEvents: local,
    log: { error: vi.fn(), info: vi.fn() },
    quit: () => ({ request: quit }),
    mcpEndpoint: { mount }
  })
  return {
    made,
    serve,
    start,
    relaunch,
    quit,
    development,
    register,
    events,
    switchList,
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
  it('Haupt-Fähigkeiten: Stellvertreter im Register, solange der Host den Haupt-Teil führt (erweiterungen/35)', async () => {
    const capabilities = createCapabilities(() => [])
    const { made } = built(true, [], { capabilities, offers: ['message-delivery'] })
    expect(capabilities.get('message-delivery')).toBeUndefined()
    made.start()
    await vi.waitFor(() => expect(capabilities.get('message-delivery')).toBeDefined())
    made.dispose()
    expect(capabilities.get('message-delivery')).toBeUndefined()
  })

  it('die Folge der Nutzer-Anbieter kommt aus dem Register des Laders (readyManifests), nicht vom Host', async () => {
    const capabilities = createCapabilities(() => [])
    const { made, userExtensions } = built(true, [], { capabilities, offers: ['message-delivery'] })
    expect(userExtensions.readyManifests).not.toHaveBeenCalled()
    made.start()
    await vi.waitFor(() => expect(capabilities.get('message-delivery')).toBeDefined())
    expect(userExtensions.readyManifests).toHaveBeenCalled()
    made.dispose()
  })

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

  it('schaltet die Liste eine Erweiterung aus, gleicht der Host über den Katalog ab (architecture/135)', async () => {
    const { made, start, userExtensions, switchList, events } = built()
    made.start()
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1))
    userExtensions.mainParts.mockResolvedValue([])
    // Der Weg wie in der App: Einstellung → extension.disabled → localEvents → Abgleich des Hosts.
    switchList.off = ['zaehler']
    for (const listener of switchList.listeners) listener('pluginSwitches')
    expectEvent(events, 'extension.disabled', { extension: 'zaehler', reason: 'switched-off' })
    await vi.waitFor(() => expect(start.mock.results[0]?.value.dispose).toHaveBeenCalled())
  })

  it('trennt der Kern den Host wegen slow-consumer, bekommt der nächste den Cursor (ADR 0027)', () => {
    const { made, slow } = built()
    slow()(fakeConnection('lokal', 'local'), eventIdOf('q', 3))
    expect(made.host.cursor()).toBeUndefined()
    slow()(fakeConnection('host', 'extension-host'), eventIdOf('q', 4))
    expect(made.host.cursor()).toBe('q:4')
  })

  it('wartet ein Haupt-Teil auf environment.opened, startet der Host ihn gleich, wenn sein Ordner offen ist (erweiterungen/19)', () => {
    const read = readManifest(probeManifest('team', { activation: { events: ['environment.opened'] } }))
    if ('reason' in read) throw new Error('manifest')
    const of = (key: string) => ({ key, id: 'team', manifest: read.manifest, code: '' })
    // Aus einem Ordner zählt nur seiner; aus den Nutzerdaten irgendeiner.
    expect(built(true, ['/projekt']).made.host.startsAtOnce(of('team.f1'))).toBe(true)
    expect(built(true, ['/anderes']).made.host.startsAtOnce(of('team.f1'))).toBe(false)
    expect(built(true, ['/anderes']).made.host.startsAtOnce(of('team'))).toBe(true)
    expect(built(true, []).made.host.startsAtOnce(of('team'))).toBe(false)
  })

  it('ohne Adapter startet nie ein Host', async () => {
    const { made, serve, start } = built(false)
    made.start()
    await made.host.refresh()
    expect(serve).not.toHaveBeenCalled()
    expect(start).not.toHaveBeenCalled()
  })

  it('Neuladen über die Werkzeuge gilt im Entwicklungsordner des Entwicklermodus; die Fenster erfahren es (erweiterungen/13)', async () => {
    const { made, development, events, register, userExtensions } = built()
    // Der Grant einer Session; Pipe und Token gehören der Erweiterungs-Entwicklung (erweiterungen/32).
    const grant = { environment: absolutePath('/projekt'), target: { id: 'zaehler', place: 'folder' } } as const
    const reload = () => made.routes.extensionToolAnswers.answer(grant, 'reload')
    // Die Erweiterungs-Entwicklung ist aus: `switched-off` (erweiterungen/32, Kriterium 7).
    expect(await reload()).toEqual({ reason: 'switched-off' })
    const offer = register.add('extension-development', 'trust-exemption', {
      covers: () => ({ value: false }),
      folder: () => ({ value: development.chosen })
    })
    // Geht sie an, gilt die Ausnahme sofort neu (`onChange`).
    expect(userExtensions.exemptionChanged).toHaveBeenCalledOnce()
    expect(await reload()).toEqual({ reason: 'not-development-folder' })
    // Der Ordner des Repos ist kein Entwicklungsordner, nur der Ordner der einen Erweiterung.
    development.chosen = absolutePath('/projekt')
    expect(await reload()).toEqual({ reason: 'not-development-folder' })
    development.chosen = zaehler
    expect(await reload()).toMatchObject({ ok: true, result: { id: 'zaehler' } })
    expectEvent(events, 'extension.reloaded', { extension: 'zaehler', kind: 'user' })
    offer.dispose()
    expect(userExtensions.exemptionChanged).toHaveBeenCalledTimes(2)
    expect(await reload()).toEqual({ reason: 'switched-off' })
  })
})
