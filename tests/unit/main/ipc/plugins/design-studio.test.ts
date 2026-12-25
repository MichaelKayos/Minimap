/**
 * Der Haupt-Teil des Design-Studios am Schalter der Liste (erweiterungen/36, Kriterien 3 und 4): Frisch ist das Studio
 * an und bietet `session-tools` an, startet aber erst beim ersten Gebrauch (Q17). Ein Start aus dem Studio bekommt
 * den Werkzeugsatz „studio“, jeder andere keinen. Abgeschaltet gibt es ohne Neustart keinen Anbieter des Studios mehr,
 * also keinen neuen Grant, die Anmeldung bei den Gästen endet, die Pipe schließt, und Ollama verliert das Werkzeug.
 */
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { jsonStudio } from '@src/main/adapters/app-data/studio-profile'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { STUDIO_ALLOWED_TOOLS } from '@src/shared/studio/studio-tool'
import type { PluginSwitches } from '@src/shared/plugins/order'
import { createCapabilities } from '@src/main/ipc/plugins/capabilities'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { designStudioMain } from '@src/main/ipc/plugins/design-studio'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createSettings } from '@src/main/settings'
import { fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { fakeCaptureStore } from '@tests/fakes/capture-store'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeLocalToolHost } from '@tests/fakes/local-tool-host'
import { routeHarness } from '@tests/support/route-harness'

const environment = absolutePath('/projekt')
const log = { error: vi.fn(), info: vi.fn(), warn: vi.fn() }

function started(switches: PluginSwitches) {
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  settings.set('pluginSwitches', switches)
  const capabilities = createCapabilities(() => ['design-studio'])
  const contributions = createPluginContributions(log)
  const host = fakeLocalToolHost()
  const listening = vi.spyOn(host, 'listen')
  const registration = { dispose: vi.fn() }
  const offer = { dispose: vi.fn() }
  const guests = {
    register: vi.fn(() => registration),
    studio: { checkTab: () => undefined, runCheck: vi.fn(), onHostEvent: () => ({ dispose() {} }) },
    isChat: () => false
  }
  const offerStudio = vi.fn(() => offer)
  const core = {
    ports: { captureStore: () => fakeCaptureStore(), studioTool: () => host },
    studioProfile: jsonStudio(memoryAppData().appData),
    appFiles: { file: (...parts: string[]) => absolutePath(`/daten/${parts.join('/')}`) },
    files: memoryFiles({}),
    watcher: fakeFileWatcher(),
    registry: { environmentOf: () => null },
    log,
    list: { environmentSessions: async () => [] },
    terminals: {},
    platform: { id: 'linux' as const },
    cli: { listAgents: async () => [] },
    scopes: createConnectionScopes(() => {}),
    system: { dialog: {} },
    guests,
    localTools: { offerStudio }
  }
  routeHarness<Page>((router) =>
    switchMainPlugins([designStudioMain], router, core as never, log, { settings, capabilities, contributions })
  )
  const switchTo = (state: 'on' | 'off') => settings.set('pluginSwitches', { 'design-studio': state })
  return { capabilities, contributions, guests, registration, offer, offerStudio, host, listening, switchTo }
}

const startOf = (capabilities: ReturnType<typeof createCapabilities>, start: object) =>
  Promise.all(
    capabilities.all('session-tools').map((provider) => provider.start({ environment, root: environment, start }))
  )

describe('Design-Studio am Schalter (erweiterungen/36)', () => {
  it('frisch an: ein Anbieter von session-tools, gestartet erst beim ersten Gebrauch', async () => {
    const { capabilities, guests, offerStudio } = started({})
    expect(capabilities.all('session-tools')).toHaveLength(1)
    expect(guests.register).not.toHaveBeenCalled()
    expect(offerStudio).not.toHaveBeenCalled()
    const [plain] = await startOf(capabilities, {})
    expect(plain).toEqual({ value: undefined })
    expect(guests.register).toHaveBeenCalledTimes(1)
    expect(offerStudio).toHaveBeenCalledTimes(1)
  })

  it('ein Start aus dem Studio bekommt den Werkzeugsatz „studio“', async () => {
    const { capabilities, listening } = started({})
    const [made] = await startOf(capabilities, { studio: true })
    expect(made).toEqual({
      value: {
        server: 'studio',
        config: expect.stringMatching(/^\/daten\/studio-tool\//),
        allowedTools: [...STUDIO_ALLOWED_TOOLS]
      }
    })
    expect(listening).toHaveBeenCalled()
  })

  it('abgeschaltet: kein Anbieter mehr, die Anmeldung bei den Gästen und das Angebot an Ollama enden', async () => {
    const { capabilities, registration, offer, switchTo } = started({})
    await startOf(capabilities, {})
    switchTo('off')
    expect(capabilities.all('session-tools')).toEqual([])
    expect(registration.dispose).toHaveBeenCalled()
    expect(offer.dispose).toHaveBeenCalled()
    expect(await startOf(capabilities, { studio: true })).toEqual([])
    switchTo('on')
    expect(capabilities.all('session-tools')).toHaveLength(1)
  })

  it('abgeschaltet: Die Pipe des MCP-Servers „studio“ schließt, an ihr lauscht niemand mehr (Kriterium 3)', async () => {
    const { capabilities, host, switchTo } = started({})
    await startOf(capabilities, { studio: true })
    expect(() => host.connect()).not.toThrow()
    switchTo('off')
    await vi.waitFor(() => expect(() => host.connect()).toThrow())
  })
})

describe('Produktmodell für ecs.* (studio-ecs/33)', () => {
  it('das Studio bietet es an und startet erst mit der Frage danach; abgeschaltet fehlt es', async () => {
    const { contributions, guests, switchTo } = started({})
    expect(guests.register).not.toHaveBeenCalled()
    await expect(contributions.ecsModel()?.read(environment)).resolves.toMatchObject({ expected: null, active: null })
    expect(guests.register).toHaveBeenCalledTimes(1)
    switchTo('off')
    expect(contributions.ecsModel()).toBeUndefined()
  })
})

describe('Laufende Aufträge des Studios (erweiterungen/36, Kriterium 3)', () => {
  it('vor dem Start und ohne wartenden Auftrag keine laufende Arbeit; der Start bleibt dabei aus', async () => {
    const { contributions, guests, capabilities } = started({})
    expect(contributions.runningWorkOf('design-studio')).toEqual([])
    expect(guests.register).not.toHaveBeenCalled()
    await startOf(capabilities, {})
    expect(contributions.runningWorkOf('design-studio')).toEqual([])
  })
})
