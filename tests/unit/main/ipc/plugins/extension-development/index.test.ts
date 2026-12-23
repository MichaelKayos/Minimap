/**
 * Der Haupt-Teil der Erweiterungs-Entwicklung am Schalter der Liste (erweiterungen/32, Kriterien 2, 6 und 8): Frisch
 * ist sie aus, und es gibt keinen Anbieter von `trust-exemption` oder `session-tools`, also keinen Werkzeugsatz
 * „extensions“ für Sessions. An gibt sie ihn nur einer Session, die eine Erweiterung baut und nicht aus dem Studio
 * kommt. Abgeschaltet sind beide ohne Neustart weg, und die Dateien der Grants sagen `{ off: true }`.
 */
import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { EXTENSION_ALLOWED_TOOLS } from '@src/shared/extension-tools/tools'
import type { PluginSwitches } from '@src/shared/plugins/order'
import { createCapabilities } from '@src/main/ipc/plugins/capabilities'
import { extensionDevelopmentMain } from '@src/main/ipc/plugins/extension-development'
import { createExtensionToolAnswers } from '@src/main/ipc/plugins/extension-tool-answers'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createSettings } from '@src/main/settings'
import { fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { fakeLocalToolHost } from '@tests/fakes/local-tool-host'
import { routeHarness } from '@tests/support/route-harness'

const environment = absolutePath('/projekt')
const target = { id: 'zaehler', place: 'folder' } as const
const log = { error: vi.fn(), info: vi.fn() }

function started(switches: PluginSwitches) {
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  settings.set('pluginSwitches', switches)
  const capabilities = createCapabilities(() => ['extension-development'])
  const host = fakeLocalToolHost()
  const answers = createExtensionToolAnswers({
    userFolder: absolutePath('/daten/extensions'),
    extensions: { list: async () => [], readyManifests: () => [] },
    supervisor: { failures: () => new Map(), refresh: async () => {}, forget: () => {} },
    developmentFolder: () => undefined,
    platform: 'posix'
  })
  const core = {
    ports: { extensionTools: () => host },
    extensionProfile: jsonExtensions(memoryAppData().appData, { error: () => {} }),
    appFiles: {
      file: (...parts: string[]) => absolutePath(`/daten/${parts.join('/')}`),
      info: () => ({ version: '0.1.0', packaged: false }) as never,
      bundled: (...parts: string[]) => `/app/${parts.join('/')}`
    },
    files: { readText: async () => ({ reason: 'missing' as const }) },
    platform: { id: 'linux' as const },
    registry: { environmentOf: () => null },
    system: { dialog: { chooseFolder: async () => null } },
    userExtensions: { exemptionChanged: vi.fn() },
    extensionHost: { refresh: async () => {} },
    extensionToolAnswers: answers,
    quitting: () => false
  }
  routeHarness<Page>((router) =>
    switchMainPlugins([extensionDevelopmentMain], router, core, log, { settings, capabilities })
  )
  const switchTo = (state: 'on' | 'off') => settings.set('pluginSwitches', { 'extension-development': state })
  return { capabilities, host, switchTo }
}

const startOf = (capabilities: ReturnType<typeof createCapabilities>, start: object) =>
  Promise.all(
    capabilities.all('session-tools').map((provider) => provider.start({ environment, root: environment, start }))
  )

describe('Erweiterungs-Entwicklung am Schalter (erweiterungen/32)', () => {
  it('frisch aus: kein Anbieter von trust-exemption und session-tools', () => {
    const { capabilities } = started({})
    expect(capabilities.get('trust-exemption')).toBeUndefined()
    expect(capabilities.all('session-tools')).toEqual([])
  })

  it('an: der Werkzeugsatz „extensions“ nur für eine Session, die eine Erweiterung baut, nie aus dem Studio', async () => {
    const { capabilities } = started({ 'extension-development': 'on' })
    expect(capabilities.get('trust-exemption')).toBeDefined()
    const [built] = await startOf(capabilities, { extension: target })
    expect(built).toEqual({
      value: {
        server: 'extensions',
        config: expect.stringMatching(/^\/daten\/studio-tool\/ext-/),
        allowedTools: [...EXTENSION_ALLOWED_TOOLS]
      }
    })
    expect(await startOf(capabilities, {})).toEqual([{ value: undefined }])
    expect(await startOf(capabilities, { studio: true, extension: target })).toEqual([{ value: undefined }])
  })

  it('abgeschaltet sind beide Anbieter ohne Neustart weg; der Grant sagt { off: true }', async () => {
    const { capabilities, host, switchTo } = started({ 'extension-development': 'on' })
    await startOf(capabilities, { extension: target })
    switchTo('off')
    expect(capabilities.get('trust-exemption')).toBeUndefined()
    expect(capabilities.all('session-tools')).toEqual([])
    await vi.waitFor(() => {
      const grant = [...host.configs.entries()].find(([key]) => key.endsWith('-grant'))?.[1]
      expect(JSON.parse(grant ?? '{}')).toEqual({ off: true })
    })
  })
})
