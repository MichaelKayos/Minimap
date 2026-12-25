/**
 * Der Haupt-Teil der Interaktionsseiten (wie die Inbox, erweiterungen/08): Er steht in `mainPlugins`, baut seine
 * Dienste selbst (`provides`), meldet den Bereich `interactions` an, gibt den Läufen seine Operationen und dem Kern
 * die Frage nach seinen Gästen (`contributes`). Abgeschaltet hat kein Lauf die Operationen, und die gespeicherten
 * Fragen bleiben unberührt; wieder eingeschaltet sind sie da.
 */
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { describe, expect, it, vi } from 'vitest'
import { mainPlugins } from '@src/main/ipc/plugins'
import { createTraceStore } from '@src/main/diagnostics/trace-store'
import { testGitMain } from './test-git-main'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { interactionsMain } from '@src/main/ipc/plugins/interactions'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { APP_FILES } from '@src/main/ports/app-data'
import { createSettings } from '@src/main/settings'
import { absolutePath as at } from '@src/shared/brands'
import { messages } from '@src/shared/i18n/current'
import { interactionAccess } from '@src/shared/contract/interaction-access'
import { interactions } from '@src/shared/contract/interactions'
import { AGENT_TOKEN_VARIABLE } from '@src/shared/agent-api/caller-tokens'
import { createContributedOperations, createSessionTokens, sessionVariables } from '@src/main/agent-api'
import { contractOf } from '@src/shared/plugins/registry'
import { fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import { routeHarness } from '@tests/support/route-harness'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakeInteractionPackages } from '@tests/fakes/interaction-packages'
import { fakeNetworkTransport } from '@tests/fakes/network-transport'
import { fakePackageDrafts } from '@tests/fakes/package-drafts'
import { memoryFiles } from '@tests/fakes/memory-files'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

const SESSION = sid('11111111-1111-4111-8111-111111111111')

/** Eine Auswahlfrage als Custom-Seite. */
const question = {
  requestKey: 'k1',
  content: {
    type: 'custom',
    package: 'fragen',
    question: {
      id: 'q',
      options: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' }
      ]
    }
  }
}

/**
 * Die Umgebung `/projekt` ist offen und eingeschaltet; der Speicher der Fragen ist der echte über App-Daten im
 * Speicher. Der Schalter der Liste wie im Zusammenbau.
 */
function setUp({ enabled = true, extra = {} as Record<string, unknown>, core = {} as object } = {}) {
  const { appData, files } = memoryAppData({ [APP_FILES.interactionSettings]: { '/projekt': { enabled } } })
  const tokens = createSessionTokens()
  const operations = createContributedOperations()
  const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn() }
  const parts = {
    ports: extra,
    platform: { id: 'linux' },
    interactionProfile: interactionProfileOf(appData, log, 'posix'),
    // Die Teamvorlagen (Ticket 23) liest der Katalog aus dem Projekt; hier gibt es keine.
    files: memoryFiles({}),
    appFiles: { file: (name: string) => `/profil/${name}` },
    log,
    registry: {
      environmentPages: () => [{ environment: { path: at('/projekt') } }],
      pages: () => [],
      environmentOf: () => ({ path: at('/projekt') })
    },
    agentRuns: tokens.runs,
    ...core,
    scopes: createConnectionScopes(() => {})
  } as unknown as Parameters<typeof interactionsMain.routes>[1]['core']
  const contributions = createPluginContributions({ error: vi.fn() })
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  // Die globale Vorgabe `interactionsDefault` (Ticket 10) liest der Teil aus den Einstellungen; den Behälter wie im
  // Zusammenbau (`RouteDependencies.contributions`).
  Object.assign(parts, { settings, contributions })
  const route = routeHarness((router) =>
    switchMainPlugins([interactionsMain], router, parts, log, { settings, contributions, operations })
  )
  return { contributions, route, settings, files, tokens, operations }
}

/** Ein Lauf der Session, der die Agenten-API schon fragte, und sein Weg zu den Operationen der Erweiterung. */
function connectedRun({ tokens, operations }: ReturnType<typeof setUp>, asked: object = question) {
  const issued = sessionVariables(tokens, () => at('/projekt'))({
    ...{ cwd: '/projekt', sessionId: SESSION, provider: 'claude' }
  })!
  const { hold: _hold, ...bound } = tokens.recognize(issued.variables[AGENT_TOKEN_VARIABLE]!)!
  const caller = { kind: 'minimap-agent' as const, ...bound }
  const call = async (id: string, input: object) => {
    const handler = operations.handlerFor(id, at('/projekt'))
    if (!handler) return { reason: 'extension-off' }
    const reply = await handler.run({ caller, input, signal: new AbortController().signal } as never)
    return reply as { ok: true; value: Record<string, unknown> } | { reason: string }
  }
  return { call, ask: () => call('interactions.create', asked), end: issued.end }
}

/** Die ID der Frage aus der Antwort auf `interactions.create`. */
const idOf = (created: Awaited<ReturnType<ReturnType<typeof connectedRun>['ask']>>) => {
  if (!('value' in created)) throw new Error(JSON.stringify(created))
  return String(created.value['interactionId'])
}

describe('Haupt-Teil der Interaktionsseiten', () => {
  it('steht in der Liste der Haupt-Teile', () => {
    expect(mainPlugins(createTraceStore().ports, testGitMain())).toContain(interactionsMain)
  })

  it('meldet jeden Kanal des Bereichs `interactions` genau einmal an', () => {
    const { route } = setUp()
    const channels = Object.values(contractOf([interactionsMain.plugin])).flatMap((area) =>
      Object.values(area as Record<string, { kind: string; channel: string }>)
        .filter(({ kind }) => kind === 'request' || kind === 'message')
        .map(({ channel }) => channel)
    )
    expect(channels.length).toBeGreaterThan(0)
    for (const channel of channels) expect(route.registered.get(channel)).toBe(1)
  })

  it('eingeschaltet hat ein Lauf die Werkzeuge; seine Frage steht im Fenster der Umgebung', async () => {
    const given = setUp()
    const { ask, call } = connectedRun(given)
    expect(await ask()).toMatchObject({ ok: true })
    const items = await given.route.call(interactions.items, undefined, fakePage(1))
    expect(items.map((item) => item.state)).toEqual(['pending'])
    // Der Katalog (Ticket 13) steht im Zusammenbau vor dem Controller.
    expect(await call('interactions.templates', { query: 'quiz' })).toMatchObject({
      value: { recommended: { id: 'quiz' } }
    })
  })

  it('meldet jedes Warten einer Session auf ihre Seite an den Behälter (Ticket 22, Q94)', async () => {
    const given = setUp()
    const decisionWaits = vi.fn()
    given.contributions.add('probe', { decisionWaits })
    const { ask, call } = connectedRun(given)
    const interactionId = idOf(await ask())
    await call('interactions.wait', { interactionId, afterSequence: 0, waitMs: 20 })
    expect(decisionWaits).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'waiting',
        caller: expect.objectContaining({ environmentId: '/projekt', sessionId: SESSION }),
        interaction: expect.objectContaining({ id: interactionId })
      })
    )
  })

  it('bietet wartenden Workflow-Zweigen den Stand ihrer Fragen, abgeschaltet nicht (Ticket 22)', async () => {
    const given = setUp()
    const interactionId = idOf(await connectedRun(given).ask())
    const decisions = given.contributions.workflowDecisions()
    const release = { field: 'optionId', values: ['a'] }
    expect(await decisions?.verdict(at('/projekt'), interactionId, release)).toEqual({ kind: 'open', cause: 'pending' })
    expect(await decisions?.verdict(at('/anderes'), interactionId, release)).toEqual({ kind: 'open', cause: 'missing' })
    given.settings.set('pluginSwitches', { interactions: 'off' })
    expect(given.contributions.workflowDecisions()).toBeUndefined()
  })

  it.each([true, false])('nennt die Werkzeuge verfügbar, wenn der Build den Server starten kann: %s', async (can) => {
    const { route } = setUp({ core: can ? { sessionServerFiles: { start: vi.fn() } } : {} })
    expect(await route.call(interactionAccess.state, undefined, fakePage(1))).toMatchObject({ available: can })
  })

  it('abgeschaltet hat kein Lauf die Werkzeuge, und die Fragen bleiben unberührt', async () => {
    const given = setUp()
    const { ask } = connectedRun(given)
    await ask()
    const kept = structuredClone(given.files.get(APP_FILES.interactions))
    expect(kept).toBeDefined()

    given.settings.set('pluginSwitches', { interactions: 'off' })
    expect(given.contributions.isGuest({ pageId: 1 })).toBe(false)
    expect(await ask()).toEqual({ reason: 'extension-off' })
    expect(given.files.get(APP_FILES.interactions)).toEqual(kept)

    // Wieder eingeschaltet liest die Erweiterung die gespeicherte Frage neu.
    given.settings.set('pluginSwitches', { interactions: 'on' })
    const items = await given.route.call(interactions.items, undefined, fakePage(1))
    expect(items.map((item) => item.state)).toEqual(['pending'])
    expect(await ask()).toMatchObject({ ok: true })
  })

  it('fragt vor dem Abschalten, solange eine Session verbunden ist; ohne Lauf und beim Beenden nicht', async () => {
    const given = setUp()
    const { contributions } = given
    expect(contributions.runningWorkOf('interactions')).toEqual([])

    // Gefragt wird, sobald eine Session die Seiten nutzt: Vorher verlöre sie beim Abschalten nichts.
    const { end, ask } = connectedRun(given)
    await ask()
    expect(contributions.runningWorkOf('interactions')).toEqual([messages().interactions.closing(1)])
    // Beim Beenden fragt der Kern schon nach der Session selbst: keine zweite Zeile, kein Anhalten.
    expect(contributions.runningWork()).toEqual([])
    expect(contributions.running()).toBe(0)

    end()
    expect(contributions.runningWorkOf('interactions')).toEqual([])
  })

  it('Rangfolge (Ticket 10, Q92): die Wahl der Umgebung schlägt die Vorgabe für alle, „wie für alle“ folgt ihr', async () => {
    const given = setUp({ enabled: false, core: { sessionServerFiles: { start: vi.fn() } } })
    const page = fakePage(1)
    given.settings.set('interactionsDefault', true)
    const { ask } = connectedRun(given)
    expect(await ask()).toEqual({ reason: 'extension-off' })
    expect(await given.route.call(interactionAccess.state, undefined, page)).toMatchObject({
      choice: 'off',
      globalDefault: true,
      active: false,
      source: 'environment'
    })
    expect(await given.route.call(interactionAccess.choose, { choice: 'default' }, page)).toMatchObject({
      active: true,
      source: 'default'
    })
    expect(await ask()).toMatchObject({ ok: true })
    // Ein- und Ausschalten schreibt nur die App-Daten, nie eine Konfiguration von Claude.
    expect([...given.files.keys()].sort()).toEqual([APP_FILES.interactionSettings, APP_FILES.interactions].sort())
  })

  it('vermittelt mit Transport einen freigegebenen Netzaufruf beim Öffnen des Gastes, ohne Transport keinen (Ticket 35)', async () => {
    const net = fakeNetworkTransport()
    net.json('GET https://api.example.com/stand', { gruen: true })
    const browser = fakeBrowserHost()
    let network: { of(instance: string): unknown } | undefined
    const given = setUp({
      extra: {
        networkTransport: () => net.transport,
        // Seit Ticket 12 prüft die Veröffentlichung das Paket; die Entwürfe brauchen eine Seite mit Antwortweg.
        interactionPackages: () => ({
          ...fakeInteractionPackages(),
          ...fakePackageDrafts({
            fragen: {
              'index.html':
                '<meta name="viewport" content="width=device-width"><script>minimap.select(\'q\', [\'a\'])</script>'
            }
          })
        }),
        interactionGuests: (...args: unknown[]) => {
          network = args[4] as typeof network
          return browser
        }
      }
    })
    const stand = { id: 'stand', purpose: 'Stand zeigen', method: 'GET', url: 'https://api.example.com/stand' }
    const { ask } = connectedRun(given, {
      ...question,
      content: { ...question.content, network: [stand] }
    })
    await ask()
    const page = fakePage(1)
    const [item] = await given.route.call(interactions.items, undefined, page)
    const interactionId = item!.interactionId
    expect(await given.route.call(interactionAccess.network, { interactionId }, page)).toEqual([
      { ...stand, decision: 'ask' }
    ])
    const decide = { interactionId, version: 1, requestId: 'stand', choice: 'once' } as const
    expect(await given.route.call(interactionAccess.decideNetwork, decide, page)).toMatchObject([{ decision: 'once' }])
    const opened = await given.route.call(interactions.open, { interactionId }, page)
    expect(net.sent.map((request) => request.url)).toEqual(['https://api.example.com/stand'])
    expect('tabId' in opened && network?.of(opened.tabId)).toEqual({
      stand: { ok: true, status: 200, format: 'json', body: '{"gruen":true}', stale: false }
    })

    const without = setUp()
    const other = connectedRun(without, { ...question, content: { ...question.content, network: [stand] } })
    await other.ask()
    const [plain] = await without.route.call(interactions.items, undefined, page)
    expect(await without.route.call(interactionAccess.network, { interactionId: plain!.interactionId }, page)).toEqual({
      reason: 'unavailable'
    })
  })
})
