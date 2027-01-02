/**
 * Der Erweiterungs-Host im Zusammenbau (erweiterungen/12): Neustart mit oder ohne Erweiterungen erst als Schritt beim
 * Beenden (Q23), Verbindungen erst nach `start`, und ohne Adapter startet keiner.
 */
import { describe, expect, it, vi } from 'vitest'
import { extensionHostParts, type ExtensionHostAppParts } from '@src/main/app/extension-host-parts'
import { createContributedOperations } from '@src/main/agent-api'
import type { AppRouter } from '@src/main/ipc/sender'
import { createCapabilities, type Capabilities } from '@src/main/ipc/plugins/capabilities'
import { absolutePath, eventIdOf } from '@src/shared/brands'
import { app } from '@src/shared/contract/app'
import { useLanguage } from '@src/shared/i18n/current'
import { fakeConnection, fakePage } from '@tests/fakes/connection'
import { EXTENSION_API_CALLS } from '@src/shared/extension-api/base-calls'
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
  const isAsking = vi.fn(() => false)
  const isQuitting = vi.fn(() => false)
  const page = fakePage(7)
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
  const listed: { id: string; place: 'folder' | 'user'; state: { kind: 'ready' | 'untrusted' } }[] = [
    { id: 'zaehler', place: 'folder' as const, state: { kind: 'ready' as const } }
  ]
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
  const operations = createContributedOperations([])
  const pages = open.map((path, i) => ({ environment: { path }, page: fakePage(i + 1) }))
  const made = extensionHostParts({
    parts: withParts ? parts : undefined,
    capabilities: register,
    operations,
    router: { serve } as unknown as AppRouter,
    appFiles: {
      info: () => ({ version: '0.1.0' }) as never,
      file: (...parts: string[]) => absolutePath(`/daten/${parts.join('/')}`),
      bundled: (...parts: string[]) => `/app/${parts.join('/')}`
    },
    platform: { id: 'linux' },
    language: { chosenLanguage: () => 'de' },
    scopes: { endScopeOf: vi.fn() },
    registry: { focusedPage: () => page, environmentPages: () => pages as never },
    openEnvironments: () => pages.map(({ environment }) => absolutePath(environment.path)),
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
    quit: () => ({ request: quit, isAsking, isQuitting }),
    mcpEndpoint: { mount }
  })
  return {
    made,
    pages,
    operations,
    serve,
    start,
    relaunch,
    quit,
    isAsking,
    isQuitting,
    page,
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
  it('meldet den Aktivierungsstand nur aus der aktuellen Verbindung und für den passenden Ordner', async () => {
    const { made, pages, userExtensions } = built(true, ['/projekt', '/fremd'])
    const [main] = await userExtensions.mainParts()
    const key = 'zaehler.f1'
    if (!main) throw new Error('Probe fehlt')
    userExtensions.mainParts.mockResolvedValue([{ ...main, key }])
    userExtensions.keyOf = () => key
    const host = made.host
    const current = fakeConnection('neu', 'extension-host')
    await host.refresh()
    host.opened(current)
    host.activated?.(key, fakeConnection('alt', 'extension-host'))
    expect(host.lifecycleOf?.(key)).toBe('ready')
    host.activated?.(key, current)
    expect(host.lifecycleOf?.(key)).toBe('active')
    expect(pages[0]?.page.send).toHaveBeenCalledWith('user-extensions.lifecycle', { key, lifecycle: 'active' })
    expect(pages[1]?.page.send).not.toHaveBeenCalled()
    made.dispose()
  })

  it('eine fehlgeschlagene Liste blockiert den Start nicht', async () => {
    const { made, userExtensions } = built(true)
    userExtensions.list.mockRejectedValue(new Error('Liste fehlt'))
    made.start()
    expect(await made.waitingForTrust()).toBe(false)
    await expect(made.host.checksReady?.()).rejects.toThrow('Liste fehlt')
    made.dispose()
  })

  it.each([0, 1, 2])('Vertrauenshinweis beim Start mit %i wartenden Erweiterungen', async (count) => {
    const { made, userExtensions } = built(true)
    userExtensions.list.mockResolvedValue(
      Array.from({ length: count }, (_, index) => ({ id: String(index), place: 'user', state: { kind: 'untrusted' } }))
    )
    userExtensions.mainParts.mockResolvedValue([])
    made.start()
    expect(await made.waitingForTrust()).toBe(count > 0)
    expect(userExtensions.list).toHaveBeenCalledOnce()
    made.dispose()
  })
  it.each(['user', 'folder'] as const)('vertraut oder ausgenommen, kein Hinweis (%s)', async (place) => {
    const { made, userExtensions } = built(true)
    userExtensions.list.mockResolvedValue([{ id: 'probe', place, state: { kind: 'ready' } }])
    made.start()
    expect(await made.waitingForTrust()).toBe(false)
    made.dispose()
  })
  it('Haupt-Fähigkeiten: Stellvertreter im Register, solange der Host den Haupt-Teil führt (erweiterungen/35)', async () => {
    const capabilities = createCapabilities(() => [])
    const { made } = built(true, [], { capabilities, offers: ['message-delivery'] })
    expect(capabilities.get('message-delivery')).toBeUndefined()
    made.start()
    await vi.waitFor(() => expect(capabilities.get('message-delivery')).toBeDefined())
    made.dispose()
    expect(capabilities.get('message-delivery')).toBeUndefined()
  })

  it('am Tor ruft ein laufender Haupt-Teil mit seinen Rechten; der Schalter gilt sofort (agenten-zugriff/48)', async () => {
    const { made, operations, switchList } = built()
    const projekt = absolutePath('/projekt')
    expect(operations.callsOf('zaehler', projekt)).toBeUndefined()
    made.start()
    await vi.waitFor(() => expect(operations.callsOf('zaehler', projekt)).toEqual([...EXTENSION_API_CALLS]))
    expect(operations.callsOf('zaehler')).toEqual([...EXTENSION_API_CALLS])
    // Noch hat der Host nicht abgeglichen.
    switchList.off = ['zaehler']
    expect(operations.callsOf('zaehler', projekt)).toBeUndefined()
    expect(operations.callsOf('zaehler')).toBeUndefined()
    switchList.off = []
    made.dispose()
    expect(operations.callsOf('zaehler', projekt)).toBeUndefined()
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
    made.host.restart(false) // Eine zweite Anforderung darf den gefragten Modus nicht überschreiben.
    expect(quit).toHaveBeenCalledTimes(1)
    expect(relaunch).not.toHaveBeenCalled()
    await made.shutdown()
    expect(relaunch).toHaveBeenCalledWith(true)
  })

  it.each(['Neustart', 'Rückfrage', 'Beenden'])(
    'erklärt bei laufendem Vorgang (%s) im Fenster, warum der abgesicherte Start ausbleibt',
    async (state) => {
      const { made, page, quit, isAsking, isQuitting, relaunch } = built()
      if (state === 'Neustart') made.host.restart(false)
      if (state === 'Rückfrage') isAsking.mockReturnValue(true)
      if (state === 'Beenden') isQuitting.mockReturnValue(true)
      made.host.restart(true)
      expect(page.send).toHaveBeenCalledExactlyOnceWith(app.notice.channel, {
        message:
          state === 'Beenden'
            ? 'Minimap wird gerade beendet.'
            : 'Minimap wird gerade beendet. Brich das Beenden ab und versuche es dann erneut.',
        calm: true
      })
      expect(quit).toHaveBeenCalledTimes(state === 'Neustart' ? 1 : 0)
      await made.shutdown()
      if (state === 'Neustart') expect(relaunch).toHaveBeenCalledExactlyOnceWith(false)
      else expect(relaunch).not.toHaveBeenCalled()
    }
  )

  it('bietet nach beschlossenem Neustart auch auf Englisch keinen Abbruch an', ({ onTestFinished }) => {
    const { made, page, isQuitting } = built()
    useLanguage('en')
    onTestFinished(() => useLanguage('de'))
    made.host.restart(false)
    isQuitting.mockReturnValue(true)
    made.host.restart(true)
    expect(page.send).toHaveBeenCalledExactlyOnceWith(app.notice.channel, {
      message: 'Minimap is quitting.',
      calm: true
    })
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
