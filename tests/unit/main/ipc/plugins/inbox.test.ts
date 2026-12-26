import { createActivityLedger } from '@src/shared/registration'
/**
 * Der Haupt-Teil der Inbox (erweiterungen/08): Er steht in `mainPlugins`, baut seine Dienste selbst (`provides`),
 * meldet seine fünf Vertragsbereiche an und reicht seine Beiträge (Tray, Beenden, Sessions, Hintergrund,
 * Zustellung) in die Behälter; mit dem Bereich der Erweiterung enden ihre Routen.
 */
import { randomUUID } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { createTraceStore } from '@src/main/diagnostics/trace-store'
import { testGitMain } from './test-git-main'
import { mainPlugins } from '@src/main/ipc/plugins'
import { mainPluginStarter } from '@src/main/ipc/plugins/define'
import { inboxMain, inboxMessageDelivery, inboxNotice } from '@src/main/ipc/plugins/inbox'
import type { MainContributions } from '@src/main/ipc/plugins/contributions'
import type { ImplOf } from '@src/shared/capabilities'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { messages } from '@src/shared/i18n/current'
import { contractOf } from '@src/shared/plugins/registry'
import { routeHarness } from '@tests/support/route-harness'
import { APP_FILES } from '@src/main/ports/app-data'
import { absolutePath } from '@src/shared/brands'
import { folderKey } from '@src/shared/path-containment'
import { memoryAppData } from '@tests/fakes/app-data'
import { createAutopilotDecisionStore } from '@src/main/adapters/app-data/decision-store'

/** Die kleinsten Teile: Die Dienste halten sie nur, bis eine Anfrage kommt. */
/** Eine Zeile im Journal: eine Zustellung mit ihrer Session (wie `agent-inbox/claims.test.ts`). */
const line = JSON.stringify({
  version: 1,
  deliveries: [
    {
      id: randomUUID(),
      threadId: randomUUID(),
      messageId: randomUUID(),
      recipient: 'reviewer',
      status: 'completed',
      attempt: 1,
      updatedAt: 10,
      sessionId: 'inbox-session',
      correlationId: randomUUID(),
      responseId: randomUUID(),
      fingerprint: 'f',
      checkout: null,
      delegated: false,
      round: false,
      approved: true
    }
  ]
})
const lines = [line]
/** Das Journal der Inbox: Vor dem Start liest sie es nur (`inspect`), geöffnet wird es erst, wenn sie startet (erweiterungen/19). */
const journal = vi.fn(() =>
  Object.assign(async () => ({ reason: 'unavailable' as const }), {
    inspect: vi.fn(async function* () {
      yield* lines
    })
  })
)
/** Der Host der Inbox: Ihn baut nur ihr Start. */
const inboxHost = vi.fn(() => undefined)

function parts(extra: Record<string, unknown> = {}) {
  return {
    ports: { inboxJournal: journal, inboxHost },
    policy: {},
    platform: { id: 'linux' },
    agentProvider: {},
    appFiles: { file: (name: string) => `/profil/${name}` },
    scopes: createConnectionScopes(() => {}),
    tray: { available: () => false, refresh: vi.fn() },
    log: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
    ...extra
  } as unknown as Parameters<typeof inboxMain.routes>[1]['core']
}

type Offered = Map<string, object>

/** Startet die Inbox über eine Fähigkeit: Wer die Gespräche der Prüfung liest, startet sie (erweiterungen/27). */
function activate(offered: Offered): void {
  const threads = offered.get('review-threads') as ImplOf<'review-threads', 'main'> | undefined
  void threads?.links({ id: '00000000-0000-4000-8000-000000000001' })
}

function start(extra: Record<string, unknown> = {}) {
  const ledger = createActivityLedger()
  const added = new Map<string, MainContributions>()
  const offered: Offered = new Map()
  const sink = { add: (id: string, given: MainContributions) => (added.set(id, given), { dispose: vi.fn() }) }
  const capabilities = {
    add: (_id: string, name: string, impl: object) => (offered.set(name, impl), { dispose: vi.fn() })
  }
  let scope: { dispose(): void } | undefined
  let starter: ReturnType<typeof mainPluginStarter> | undefined
  const route = routeHarness((router) => {
    starter = mainPluginStarter(
      [inboxMain],
      router,
      parts(extra),
      { error: vi.fn() },
      { contributions: sink, capabilities, trackActivity: ledger.start }
    )
    const started = starter.start('inbox')
    scope = started?.ok ? started.scope : undefined
  })
  return { ledger, added, offered, route, scope: scope!, starter: starter! }
}

/** Die eigenen Sessions, die der Beitrag `given` meldet; ohne Beitrag keine. */
const sessionsOf = async (given: MainContributions | undefined): Promise<string[]> => [
  ...((await given?.ownSessions?.()) ?? [])
]

describe('Haupt-Teil der Inbox (erweiterungen/08)', () => {
  it('steht in der Liste der Haupt-Teile', () => {
    expect(mainPlugins(createTraceStore().ports, testGitMain()).map(({ plugin }) => plugin.id)).toContain('inbox')
  })

  it('meldet jeden Kanal seiner fünf Vertragsbereiche genau einmal an', () => {
    const { route } = start()
    const channels = Object.values(contractOf([inboxMain.plugin])).flatMap((area) =>
      Object.values(area as Record<string, { kind: string; channel: string }>)
        .filter(({ kind }) => kind === 'request' || kind === 'message')
        .map(({ channel }) => channel)
    )
    expect(channels.length).toBeGreaterThan(0)
    for (const channel of channels) expect(route.registered.get(channel)).toBe(1)
  })

  it('bietet die Zustellung als Fähigkeit message-delivery an, ohne dafür zu starten (erweiterungen/26)', () => {
    inboxHost.mockClear()
    const offered = new Map<string, object>()
    const capabilities = {
      add: (_id: string, name: string, impl: object) => (offered.set(name, impl), { dispose: vi.fn() })
    }
    routeHarness((router) => {
      const starter = mainPluginStarter([inboxMain], router, parts(), { error: vi.fn() }, { capabilities })
      starter.start('inbox')
    })
    expect([...offered.keys()]).toEqual(['message-delivery', 'review-threads', 'inbox-chats', 'agent-profiles'])
    expect(offered.get('message-delivery')).toEqual({ deliver: expect.any(Function) })
    expect(inboxHost).not.toHaveBeenCalled()
  })

  it('reicht seine Beiträge in die Behälter: Tray, Beenden, Sessions, Hintergrund', async () => {
    const { added } = start()
    const given = added.get('inbox')
    expect(Object.keys(given ?? {}).sort()).toEqual(
      [
        // Die Chats des mitgelieferten Agenten (agents-actors-and-personas/71).
        'agentChats',
        // Die Frage eines Ticketlaufs an den Nutzer (agent-inbox/13).
        'askAutopilotQuestion',
        'closing',
        // Entscheidungen, die auf eine Übergabe warten, und die Übergabe über die Inbox (agent-driven-interactions/21).
        'decisionWaits',
        'environmentOpened',
        'handoverInbox',
        'keepsAlive',
        'ownSessions',
        'running',
        'tray',
        'trayArrived'
      ].sort()
    )
    // Ohne laufende Zustellung hält die Inbox nichts auf und hat noch keinen Tray-Abschnitt; ihre Sessions stehen im Journal.
    expect(given?.running?.()).toBe(0)
    expect(given?.keepsAlive?.()).toBe(false)
    expect(await sessionsOf(given)).toEqual(['inbox-session'])
    expect(given?.tray?.()).toBeUndefined()
  })

  it('vor dem ersten Gebrauch baut sie keinen Dienst; ein auslösender Beitrag startet sie (erweiterungen/19)', () => {
    inboxHost.mockClear()
    const { added, offered } = start()
    const given = added.get('inbox')
    expect(given?.running?.()).toBe(0)
    expect(given?.keepsAlive?.()).toBe(false)
    expect(inboxHost).not.toHaveBeenCalled()
    activate(offered)
    expect(inboxHost).toHaveBeenCalledOnce()
    activate(offered)
    expect(inboxHost).toHaveBeenCalledOnce()
  })

  it('die Übersicht der Startseite fragt ihre Sessions, ohne dass sie startet: nur die Journale werden gelesen (erweiterungen/19)', async () => {
    inboxHost.mockClear()
    journal.mockClear()
    const { added, offered } = start()
    const given = added.get('inbox')
    // Die Startseite fragt je zuletzt geöffnetem Ordner (`sessions.overviews` → `hiddenSessionIds`).
    const before = await sessionsOf(given)
    expect(before).toEqual(['inbox-session'])
    expect(await sessionsOf(given)).toEqual(before)
    expect(inboxHost).not.toHaveBeenCalled()
    const opened = journal.mock.results[0]?.value as ReturnType<typeof journal> | undefined
    expect(opened?.inspect).toHaveBeenCalledOnce()
    expect(given?.running?.()).toBe(0)
    // Gestartet antwortet die Zustellung selbst, mit denselben Sessions.
    activate(offered)
    expect(inboxHost).toHaveBeenCalledOnce()
    expect(await sessionsOf(given)).toEqual(before)
  })

  it('abgeschaltet schließt sie ihre Zustellung; ein neuer Start wartet, bis die Journale zu sind (erweiterungen/08)', async () => {
    const { scope, starter, offered } = start()
    activate(offered)
    expect(starter.closing('inbox')).toBeUndefined()
    scope.dispose()
    const closing = starter.closing('inbox')
    expect(closing).toBeInstanceOf(Promise)
    await closing
    expect(starter.closing('inbox')).toBeUndefined()
  })

  it('nennt beim Beenden ihre laufenden Turns mit Texten aus ihrem Katalog (erweiterungen/08)', async () => {
    const { added, offered } = start()
    const given = added.get('inbox')
    activate(offered)
    expect(given?.closing?.(1)).toBe('1 Inbox-Turn wird beendet.')
    expect(given?.closing?.(3)).toBe('3 Inbox-Turns werden beendet.')
  })

  it('Hinweis des Systems: Texte aus ihrem Katalog, angezeigt über den Port `systemNotice` (erweiterungen/08)', () => {
    const show = vi.fn()
    inboxNotice(show)(2)
    const text = messages().inboxAlerts
    expect(show).toHaveBeenCalledWith({ title: text.title, body: text.count(2) })
  })

  it('folgt beim Öffnen der Umgebung ihren Entscheidungsläufen und fragt dabei `workflowDecisions` (Ticket 22)', async () => {
    const root = absolutePath('/repo')
    const run = {
      ticket: '.scratch/feature/issues/01.md',
      startedAt: 1,
      checkout: null,
      cwd: root,
      sessionId: 'session-1',
      actor: 'agent:orchestrator',
      interactionId: 'release-1',
      release: { field: 'optionId', values: ['yes'] },
      phase: 'active'
    }
    const { appData } = memoryAppData({
      [APP_FILES.autopilotDecisions]: { [folderKey(root, 'posix')]: [run] }
    })
    const verdict = vi.fn(async () => ({ kind: 'open', cause: 'missing' }) as const)
    const { added, ledger } = start({
      autopilotDecisions: createAutopilotDecisionStore(appData, { error: vi.fn() }, 'posix'),
      agentProvider: {
        sessions: { listAgents: vi.fn(), backgroundTurns: { resumable: vi.fn(), stop: vi.fn(), resume: vi.fn() } }
      },
      terminals: {
        withBackgroundLease: (_id: unknown, work: () => Promise<unknown>) => work(),
        isAttached: () => false
      },
      registry: { focusedPage: () => undefined },
      watcher: { watch: () => ({ close() {}, dispose() {} }) },
      contributions: { workflowDecisions: () => ({ verdict }) }
    })
    const opened = added.get('inbox')?.environmentOpened?.(root)
    expect(ledger.read(root)).toMatchObject([{ source: { owner: 'inbox', name: 'attention', kind: 'observers' } }])
    try {
      await vi.waitFor(() => expect(verdict).toHaveBeenCalledWith(root, 'release-1', run.release))
    } finally {
      opened?.dispose()
      expect(ledger.read(root)[0]?.ended).toBeDefined()
    }
  })

  it('meldet die blockierende Frage eines Autopilot-Laufs aus `decisionWaits` an (Ticket 22, Q94)', async () => {
    const root = absolutePath('/repo')
    const { appData, files } = memoryAppData()
    const stateOf = vi.fn(() => ({
      runs: [
        {
          ticket: '.scratch/f/issues/03.md',
          start: 500,
          result: 'running',
          sessionId: 'session-1',
          worktree: '/repo/w'
        }
      ]
    }))
    const given = start({
      autopilotDecisions: createAutopilotDecisionStore(appData, { error: vi.fn() }, 'posix'),
      autopilot: { stateOf },
      agentProvider: {
        sessions: { listAgents: vi.fn(), backgroundTurns: { resumable: vi.fn(), stop: vi.fn(), resume: vi.fn() } }
      },
      terminals: {
        withBackgroundLease: (_id: unknown, work: () => Promise<unknown>) => work(),
        isAttached: () => false
      },
      contributions: { workflowDecisions: () => undefined }
    }).added.get('inbox')
    const interaction = { id: 'frage-1', purpose: 'decision', mode: 'blocking' }
    given?.decisionWaits?.({
      kind: 'waiting',
      caller: { environmentId: root, principal: 'claude', sessionId: 'session-1' },
      interaction
    } as unknown as Parameters<NonNullable<MainContributions['decisionWaits']>>[0])
    await vi.waitFor(() =>
      expect(files.get(APP_FILES.autopilotDecisions)).toEqual({
        [folderKey(root, 'posix')]: [
          expect.objectContaining({ sessionId: 'session-1', interactionId: 'frage-1', startedAt: 500 })
        ]
      })
    )
    expect(stateOf).toHaveBeenCalledWith(root)
  })

  it('die Zustellung eines Workflows nennt das angelegte Gespräch für die Ereignisse (architecture/127)', async () => {
    const done = vi.fn()
    const create = vi.fn(async () => ({ ok: true as const, id: 'gespraech' }))
    const { deliver } = inboxMessageDelivery({ create } as never, () => ({ done }))
    const environment = '/projekte/demo' as never
    const target = 'agent:architekt'
    expect(await deliver({ environment, text: 'Bitte prüfen', target })).toEqual({ value: { threadId: 'gespraech' } })
    expect(done).toHaveBeenLastCalledWith('gespraech')
    create.mockResolvedValueOnce({ reason: 'failed' } as never)
    expect(await deliver({ environment, text: 'Nochmal', target })).toEqual({ reason: 'uncertain' })
    expect(done).toHaveBeenLastCalledWith(undefined)
    create.mockRejectedValueOnce(new Error('weg'))
    await expect(deliver({ environment, text: 'Zuletzt', target })).rejects.toThrow('weg')
    expect(done).toHaveBeenCalledTimes(3)
  })
})
