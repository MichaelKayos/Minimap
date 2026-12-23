/**
 * Der Haupt-Teil der Interaktionsseiten (wie die Inbox, erweiterungen/08): Er steht in `mainPlugins`, baut seine
 * Dienste selbst (`provides`), meldet den Bereich `interactions` an und gibt dem Kern die Vorbereitung eines Laufs
 * für `minimap-interactions` und die Frage nach seinen Gästen (`contributes`). Abgeschaltet bekommt kein Lauf den
 * Server, eine schon verbundene Session ruft ins Leere, und die gespeicherten Fragen bleiben unberührt; wieder
 * eingeschaltet sind sie da.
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
import { INTERACTIONS_SERVER, INTERACTIONS_TOKEN_VARIABLE } from '@src/shared/interactions/mcp'
import { contractOf } from '@src/shared/plugins/registry'
import { fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { fakeLocalToolHost } from '@tests/fakes/local-tool-host'
import { sid } from '@tests/fakes/session-id'
import { routeHarness } from '@tests/support/route-harness'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakeInteractionPackages } from '@tests/fakes/interaction-packages'
import { fakeNetworkTransport } from '@tests/fakes/network-transport'
import { fakePackageDrafts } from '@tests/fakes/package-drafts'
import { memoryFiles } from '@tests/fakes/memory-files'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

const run = { cwd: at('/projekt'), sessionId: sid('11111111-1111-4111-8111-111111111111'), runId: 'r1' }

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
 * Die Umgebung `/projekt` ist offen und für den MCP-Server eingeschaltet; der Speicher der Fragen ist der echte über
 * App-Daten im Speicher. Mit `tool` kann der Build den Server starten. Der Schalter der Liste wie im Zusammenbau.
 */
function setUp({ tool = true, enabled = true, extra = {} as Record<string, unknown> } = {}) {
  const { appData, files } = memoryAppData({ [APP_FILES.interactionSettings]: { '/projekt': { enabled } } })
  const host = fakeLocalToolHost()
  const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn() }
  const parts = {
    ports: {
      canonicalPath: async (path: string) => path,
      ...(tool && { interactionsTool: () => host }),
      ...extra
    },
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
    opener: { recentEnvironments: () => [] },
    worktrees: { rootsOf: () => [] },
    scopes: createConnectionScopes(() => {})
  } as unknown as Parameters<typeof interactionsMain.routes>[1]['core']
  const contributions = createPluginContributions({ error: vi.fn() })
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  // Die globale Vorgabe `interactionsDefault` (Ticket 10) liest der Teil aus den Einstellungen; den Behälter wie im
  // Zusammenbau (`RouteDependencies.contributions`).
  Object.assign(parts, { settings, contributions })
  const route = routeHarness((router) =>
    switchMainPlugins([interactionsMain], router, parts, log, { settings, contributions })
  )
  return { contributions, route, settings, files, host }
}

/** Ein Lauf mit Server: die Pipe, eingelöst mit dem Token aus seinem Eintrag des Servers. */
async function connectedRun(given: ReturnType<typeof setUp>, asked: object = question) {
  const prepared = await given.contributions.interactionLaunch(run)
  const token = prepared?.servers[INTERACTIONS_SERVER]?.env[INTERACTIONS_TOKEN_VARIABLE]
  const pipe = given.host.connect()
  expect(await pipe.send({ id: 1, op: 'redeem', token, pid: 1, ppid: 2, cwd: '/projekt' })).toEqual({
    id: 1,
    value: { bound: true }
  })
  const ask = (id: number) => pipe.send({ id, op: 'call', tool: 'create_interaction', input: asked })
  return { prepared, ask, pipe }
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

  it('bereitet eingeschaltet einen Lauf vor; seine Frage steht im Fenster der Umgebung', async () => {
    const given = setUp()
    const { prepared, ask, pipe } = await connectedRun(given)
    expect(prepared?.servers).toHaveProperty(INTERACTIONS_SERVER)
    // Ein Lauf bekommt den Server als Daten, keine Datei (B22).
    expect(given.host.configs.size).toBe(0)
    expect(await ask(2)).toMatchObject({ id: 2, value: expect.any(Object) })
    const items = await given.route.call(interactions.items, undefined, fakePage(1))
    expect(items.map((item) => item.state)).toEqual(['pending'])
    // Der Katalog (Ticket 13) steht im Zusammenbau vor dem Controller.
    const found = await pipe.send({ id: 3, op: 'call', tool: 'list_templates', input: { query: 'quiz' } })
    expect(found).toMatchObject({ id: 3, value: { recommended: { id: 'quiz' } } })
    await prepared?.release()
  })

  it('meldet jedes Warten einer Session auf ihre Seite an den Behälter (Ticket 22, Q94)', async () => {
    const given = setUp()
    const decisionWaits = vi.fn()
    given.contributions.add('probe', { decisionWaits })
    const { ask, prepared, pipe } = await connectedRun(given)
    const asked = (await ask(2)) as { value: { interactionId: string } }
    const input = { interactionId: asked.value.interactionId, afterSequence: 0, waitMs: 20 }
    await pipe.send({ id: 3, op: 'call', tool: 'wait_for_response', input })
    expect(decisionWaits).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'waiting',
        caller: expect.objectContaining({ environmentId: '/projekt', sessionId: run.sessionId }),
        interaction: expect.objectContaining({ id: asked.value.interactionId })
      })
    )
    await prepared?.release()
  })

  it('bietet wartenden Workflow-Zweigen den Stand ihrer Fragen, abgeschaltet nicht (Ticket 22)', async () => {
    const given = setUp()
    const { ask, prepared } = await connectedRun(given)
    const asked = (await ask(2)) as { value: { interactionId: string } }
    const decisions = given.contributions.workflowDecisions()
    const release = { field: 'optionId', values: ['a'] }
    expect(await decisions?.verdict(at('/projekt'), asked.value.interactionId, release)).toEqual({
      kind: 'open',
      cause: 'pending'
    })
    expect(await decisions?.verdict(at('/anderes'), asked.value.interactionId, release)).toEqual({
      kind: 'open',
      cause: 'missing'
    })
    given.settings.set('pluginSwitches', { interactions: 'off' })
    expect(given.contributions.workflowDecisions()).toBeUndefined()
    await prepared?.release()
  })

  it('ohne MCP-Prozess im Build bietet sie keine Vorbereitung, nur ihre Gäste', async () => {
    const { contributions } = setUp({ tool: false })
    expect(await contributions.interactionLaunch(run)).toBeUndefined()
    expect(contributions.isGuest({ pageId: 1 })).toBe(false)
  })

  it('abgeschaltet bekommt kein Lauf den Server, ein verbundener ruft ins Leere, die Fragen bleiben unberührt', async () => {
    const given = setUp()
    const { ask } = await connectedRun(given)
    await ask(2)
    const kept = structuredClone(given.files.get(APP_FILES.interactions))
    expect(kept).toBeDefined()

    given.settings.set('pluginSwitches', { interactions: 'off' })
    expect(await given.contributions.interactionLaunch(run)).toBeUndefined()
    expect(given.contributions.isGuest({ pageId: 1 })).toBe(false)
    expect(await ask(3)).toEqual({ id: 3, reason: 'unauthorized' })
    expect(given.files.get(APP_FILES.interactions)).toEqual(kept)

    // Wieder eingeschaltet liest die Erweiterung die gespeicherte Frage neu.
    given.settings.set('pluginSwitches', { interactions: 'on' })
    const items = await given.route.call(interactions.items, undefined, fakePage(1))
    expect(items.map((item) => item.state)).toEqual(['pending'])
    expect(await given.contributions.interactionLaunch(run)).toBeDefined()
  })

  it('fragt vor dem Abschalten, solange eine Session verbunden ist; ohne Lauf und beim Beenden nicht', async () => {
    const given = setUp()
    const { contributions } = given
    expect(contributions.runningWorkOf('interactions')).toEqual([])

    const { prepared } = await connectedRun(given)
    expect(contributions.runningWorkOf('interactions')).toEqual([messages().interactions.closing(1)])
    // Beim Beenden fragt der Kern schon nach der Session selbst: keine zweite Zeile, kein Anhalten.
    expect(contributions.runningWork()).toEqual([])
    expect(contributions.running()).toBe(0)

    await prepared?.release()
    expect(contributions.runningWorkOf('interactions')).toEqual([])
  })

  it('Rangfolge (Ticket 10, Q92): die Wahl der Umgebung schlägt die Vorgabe für alle, „wie für alle“ folgt ihr', async () => {
    const given = setUp({ enabled: false })
    const page = fakePage(1)
    given.settings.set('interactionsDefault', true)
    expect(await given.contributions.interactionLaunch(run)).toBeUndefined()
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
    const prepared = await given.contributions.interactionLaunch(run)
    expect(prepared).toBeDefined()
    await prepared?.release()
    // Ein- und Ausschalten schreibt nur die App-Daten, nie eine Konfiguration von Claude.
    expect([...given.files.keys()].sort()).toEqual([APP_FILES.interactionSettings])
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
    const { prepared, ask } = await connectedRun(given, {
      ...question,
      content: { ...question.content, network: [stand] }
    })
    await ask(2)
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
    await prepared?.release()

    const without = setUp()
    const other = await connectedRun(without, { ...question, content: { ...question.content, network: [stand] } })
    await other.ask(2)
    const [plain] = await without.route.call(interactions.items, undefined, page)
    expect(await without.route.call(interactionAccess.network, { interactionId: plain!.interactionId }, page)).toEqual({
      reason: 'unavailable'
    })
    await other.prepared?.release()
  })
})
