/**
 * Der Haupt-Teil der Interaktionsseiten (wie die Inbox, erweiterungen/08): Er steht in `mainPlugins`, baut seine
 * Dienste selbst (`provides`), meldet den Bereich `interactions` an und gibt dem Kern die Vorbereitung eines Laufs
 * für `minimap-interactions` und die Frage nach seinen Gästen (`contributes`). Abgeschaltet bekommt kein Lauf den
 * Server, eine schon verbundene Session ruft ins Leere, und die gespeicherten Fragen bleiben unberührt; wieder
 * eingeschaltet sind sie da.
 */
import { describe, expect, it, vi } from 'vitest'
import { createInteractionStore } from '@src/main/adapters/app-data/interaction-store'
import { mainPlugins } from '@src/main/ipc/plugins'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { interactionsMain } from '@src/main/ipc/plugins/interactions'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import { createSettings } from '@src/main/settings'
import { absolutePath as at } from '@src/shared/brands'
import { messages } from '@src/shared/i18n/current'
import { interactions } from '@src/shared/contract/interactions'
import { INTERACTIONS_SERVER, INTERACTIONS_TOKEN_VARIABLE } from '@src/shared/interactions/mcp'
import { contractOf } from '@src/shared/plugins/registry'
import { fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { fakeLocalToolHost } from '@tests/fakes/local-tool-host'
import { sid } from '@tests/fakes/session-id'
import { routeHarness } from '@tests/support/route-harness'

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
function setUp({ tool = true } = {}) {
  const { appData, files } = memoryAppData({ [APP_FILES.interactionSettings]: { '/projekt': { enabled: true } } })
  const host = fakeLocalToolHost()
  const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn() }
  const parts = {
    ports: {
      interactionStore: (data: AppData) => createInteractionStore(data),
      canonicalPath: async (path: string) => path,
      ...(tool && { interactionsTool: () => host })
    },
    platform: { id: 'linux' },
    appData,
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
  } as unknown as Parameters<typeof interactionsMain.routes>[1]
  const contributions = createPluginContributions({ error: vi.fn() })
  const settings = createSettings({ appData: fakeAppData(), broadcast: vi.fn(), log })
  const route = routeHarness((router) =>
    switchMainPlugins([interactionsMain], router, parts, log, { settings, contributions })
  )
  return { contributions, route, settings, files, host }
}

/** Ein Lauf mit Server: die Pipe, eingelöst mit dem Token aus seiner Datei für `--mcp-config`. */
async function connectedRun(given: ReturnType<typeof setUp>) {
  const prepared = await given.contributions.interactionLaunch(run)
  const key = [...given.host.configs.keys()][0]!
  const config = JSON.parse(given.host.configs.get(key)!) as {
    mcpServers: Record<string, { env: Record<string, string> }>
  }
  const token = config.mcpServers[INTERACTIONS_SERVER]!.env[INTERACTIONS_TOKEN_VARIABLE]
  const pipe = given.host.connect()
  expect(await pipe.send({ id: 1, op: 'redeem', token, pid: 1, ppid: 2, cwd: '/projekt' })).toEqual({
    id: 1,
    value: { bound: true }
  })
  const ask = (id: number) => pipe.send({ id, op: 'call', tool: 'create_interaction', input: question })
  return { prepared, ask }
}

describe('Haupt-Teil der Interaktionsseiten', () => {
  it('steht in der Liste der Haupt-Teile', () => {
    expect(mainPlugins.map(({ plugin }) => plugin.id)).toContain('interactions')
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
    const { prepared, ask } = await connectedRun(given)
    expect(prepared?.configPath).toBeTruthy()
    expect(await ask(2)).toMatchObject({ id: 2, value: expect.any(Object) })
    const items = await given.route.call(interactions.items, undefined, fakePage(1))
    expect(items.map((item) => item.state)).toEqual(['pending'])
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

    given.settings.set('disabledPlugins', ['interactions'])
    expect(await given.contributions.interactionLaunch(run)).toBeUndefined()
    expect(given.contributions.isGuest({ pageId: 1 })).toBe(false)
    expect(await ask(3)).toEqual({ id: 3, reason: 'unauthorized' })
    expect(given.files.get(APP_FILES.interactions)).toEqual(kept)

    // Wieder eingeschaltet liest die Erweiterung die gespeicherte Frage neu.
    given.settings.set('disabledPlugins', [])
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
})
