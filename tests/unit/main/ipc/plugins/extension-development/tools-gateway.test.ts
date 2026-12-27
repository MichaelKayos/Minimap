/**
 * Das Gateway der Werkzeuge „extensions“ der Erweiterungs-Entwicklung (erweiterungen/17, 32): Grants je Erweiterung mit
 * Dateien unter den Nutzerdaten, Token je Lauf, `resume` je offenem Ordner und `{ off: true }` beim Abschalten, solange
 * die App weiterläuft. Die Antworten geben die Regeln des Kerns (`extension-tool-answers.ts`); hier mit den echten.
 */
import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createExtensionToolAnswers } from '@src/main/ipc/plugins/extension-tool-answers'
import { createToolsGateway } from '@src/main/ipc/plugins/extension-development/tools-gateway'
import { fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { fakeLocalToolHost } from '@tests/fakes/local-tool-host'

const environment = absolutePath('/projekt')
const zaehler = absolutePath('/projekt/.minimap/extensions/zaehler')
const target = { id: 'zaehler', place: 'folder' } as const

function answersFor(development: () => ReturnType<typeof absolutePath> | undefined = () => zaehler) {
  return createExtensionToolAnswers({
    userFolder: absolutePath('/daten/extensions'),
    extensions: {
      list: async () => [{ id: 'zaehler', place: 'folder', state: { kind: 'ready' } }],
      readyManifests: () => []
    },
    supervisor: { failures: () => new Map(), refresh: async () => {}, forget: () => {} },
    developmentFolder: development,
    platform: 'posix'
  })
}

function setup(options: { quitting?: boolean; appData?: ReturnType<typeof memoryAppData>['appData'] } = {}) {
  const host = fakeLocalToolHost()
  const appData = options.appData ?? memoryAppData().appData
  let tokens = 0
  const state = { quitting: options.quitting ?? false }
  const answers = answersFor()
  const tools = createToolsGateway({
    host,
    extensionProfile: jsonExtensions(appData, { error: () => {} }),
    answers,
    quitting: () => state.quitting,
    token: () => `token-${++tokens}`
  })
  const ask = async (message: object) => host.connect().send(message)
  return { host, appData, tools, ask, state, answers }
}

const configKey = (host: ReturnType<typeof fakeLocalToolHost>) =>
  [...host.configs.keys()].find((name) => !name.endsWith('-grant'))!

const grantOf = (host: ReturnType<typeof fakeLocalToolHost>, key: string) =>
  JSON.parse(host.configs.get(`${key}-grant`) ?? '{}') as { address?: string; token?: string; off?: boolean }

describe('Grant je Erweiterung (erweiterungen/17)', () => {
  it('schreibt die Datei für --mcp-config mit Ordner und Grant, nur unter den Nutzerdaten', async () => {
    const { host, tools } = setup()

    const started = await tools.start(environment, target)

    expect(started?.config).toMatch(/^\/daten\/studio-tool\/ext-[a-z0-9]+\.json$/)
    const key = configKey(host)
    const config = JSON.parse(host.configs.get(key)!) as { mcpServers: Record<string, { env: Record<string, string> }> }
    expect(Object.keys(config.mcpServers)).toEqual(['extensions'])
    expect(config.mcpServers['extensions']?.env).toMatchObject({
      MINIMAP_EXTENSION_FOLDER: '/projekt/.minimap/extensions/zaehler',
      MINIMAP_EXTENSION_GRANT: `/daten/studio-tool/${key}-grant.json`
    })
    expect(grantOf(host, key)).toEqual({ address: 'fake-pipe', token: 'token-1' })
  })

  it('legt eine Erweiterung der Nutzerdaten in deren Ordner', async () => {
    const { host, tools } = setup()
    await tools.start(environment, { id: 'zaehler', place: 'user' })
    expect(host.configs.get(configKey(host))).toContain('"MINIMAP_EXTENSION_FOLDER": "/daten/extensions/zaehler"')
  })

  it('ohne Befehl für den MCP-Prozess (ausgeliefertes Paket) gibt es keinen Grant', async () => {
    const host = { ...fakeLocalToolHost(), server: undefined }
    const tools = createToolsGateway({
      host,
      extensionProfile: jsonExtensions(fakeAppData(), { error: () => {} }),
      answers: answersFor(),
      quitting: () => false
    })
    expect(await tools.start(environment, target)).toBeUndefined()
    expect(host.configs.size).toBe(0)
  })

  it('öffnet ein Fenster den Ordner wieder, bekommt jeder gespeicherte Grant dort ein neues Token, nur dort', async () => {
    const first = setup()
    await first.tools.start(environment, target)
    await first.tools.start(absolutePath('/anderes'), target)
    const host = fakeLocalToolHost()
    const again = createToolsGateway({
      host,
      extensionProfile: jsonExtensions(first.appData, { error: () => {} }),
      answers: first.answers,
      quitting: () => false,
      token: () => 'neu'
    })
    await again.resume(environment)
    expect(host.configs.size).toBe(2)
    expect(grantOf(host, configKey(host)).token).toBe('neu')
    expect(host.configs.get(configKey(host))).toContain('/projekt/.minimap/extensions/zaehler')
    expect(await host.connect().send({ token: 'token-1', op: 'status' })).toEqual({ reason: 'not-granted' })
  })
})

describe('Fragen über die Pipe (erweiterungen/17)', () => {
  it('ein unbekanntes Token oder eine kaputte Frage bekommt nichts', async () => {
    const { tools, ask } = setup()
    await tools.start(environment, target)
    expect(await ask({ token: 'fremd', op: 'status' })).toEqual({ reason: 'not-granted' })
    expect(await ask({ op: 'trust' })).toEqual({ reason: 'invalid-input' })
    expect(await ask({ token: 'token-1', op: 'since', since: { cursor: 'kein cursor' } })).toEqual({
      reason: 'invalid-input'
    })
  })

  it('mit Token antworten die Regeln des Kerns mit dem Grant dieses Tokens', async () => {
    const { tools, ask } = setup()
    await tools.start(environment, target)
    expect(await ask({ token: 'token-1', op: 'status' })).toEqual({
      ok: true,
      result: { id: 'zaehler', place: 'folder', state: { kind: 'ready' } }
    })
  })
})

describe('Abschalten (erweiterungen/32, Kriterium 8)', () => {
  it('solange die App weiterläuft: { off: true } in jeder Datei eines Grants, die Pipe ist zu', async () => {
    const { host, tools } = setup()
    await tools.start(environment, target)
    await tools.close()
    expect(grantOf(host, configKey(host))).toEqual({ off: true })
    expect(() => host.connect()).toThrow()
  })

  it('beim Beenden bleiben die Dateien; nur die Pipe geht zu', async () => {
    const { host, tools, state } = setup()
    await tools.start(environment, target)
    state.quitting = true
    const listened = vi.spyOn(host, 'writeConfig')
    await tools.close()
    expect(listened).not.toHaveBeenCalled()
    expect(grantOf(host, configKey(host))).toEqual({ address: 'fake-pipe', token: 'token-1' })
  })

  it('wieder an schreibt resume die Adresse der Pipe zurück in die Datei', async () => {
    const { host, tools, appData, answers } = setup()
    await tools.start(environment, target)
    await tools.close()
    const again = createToolsGateway({
      host,
      extensionProfile: jsonExtensions(appData, { error: () => {} }),
      answers,
      quitting: () => false,
      token: () => 'wieder'
    })
    await again.resume(environment)
    expect(grantOf(host, configKey(host))).toEqual({ address: 'fake-pipe', token: 'wieder' })
  })
})
