import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
/**
 * `sessions.list` der Erweiterungs-API mit nativen Sessions (session-ereignisse/07, Q12–Q17): über den echten Router
 * (`routeHarness`), das Register aus Einträgen mit der echten Zusammenfassung (`nativeOverview`).
 */
import { resolve } from 'node:path'
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { routeExtensionApi, type ExtensionApiParts } from '@src/main/ipc/routes/extension-api'
import type { ExtensionSessionSources } from '@src/main/ipc/routes/extension-api-sessions'
import { nativeOverview } from '@src/main/sessions/native-overview'
import type { NativeEntry } from '@src/main/sessions/native-store'
import type { Connection } from '@src/main/ports/connection'
import { absolutePath, type AbsolutePath, type SessionId } from '@src/shared/brands'
import { extensionApi } from '@src/shared/contract/extension-api'
import type { SessionInfo } from '@src/shared/extension-api/api'
import type { Session } from '@src/shared/session'
import { config as configSchema, runId as runIdSchema } from '@src/shared/sessions/native-values'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeConnection, fakePage } from '@tests/fakes/connection'
import { memoryFiles } from '@tests/fakes/memory-files'
import { nativeEntry, nativeRegister } from '@tests/fakes/native-entry'
import { sid } from '@tests/fakes/session-id'
import { routeHarness } from '@tests/support/route-harness'

const root = absolutePath(resolve('/repo'))
const other = absolutePath(resolve('/fremd'))
const window = fakePage(1)
const host = fakeConnection('extension-host-1', 'extension-host')

const CLAUDE = sid('11111111-1111-4111-8111-111111111111')
const CODEX = sid('22222222-2222-4222-8222-222222222222')
const FOREIGN = sid('33333333-3333-4333-8333-333333333333')
const INBOX = sid('44444444-4444-4444-8444-444444444444')

const runConfig = v.parse(configSchema, { model: 'm', effort: null, profile: 'read-only', cwd: root })
const runId = v.parse(runIdSchema, 'r1')

type Register = NonNullable<ExtensionSessionSources['native']>

/** Das Register, in dessen Zusammenfassung `archived` als archiviert gilt. */
function withArchived(register: Register, archived: SessionId): Register {
  const list = (at: AbsolutePath) => {
    const listed = register.overview.list(at)
    return {
      ...listed,
      sessions: listed.sessions.map((row) => (row.id === archived ? { ...row, archived: true } : row))
    }
  }
  return { ...register, overview: { ...register.overview, list } }
}

function cli(id: SessionId, extra: Partial<Session> = {}): Session {
  return { id, cwd: root, lastActivity: 0, archived: false, ...extra }
}

/** Die Route mit CLI-Sessions aus `environmentList` und dem Register `entries`; beide Umgebungen sind offen. */
function setup({
  cliSessions = [],
  entries = [],
  own = [],
  native = nativeRegister(entries)
}: { cliSessions?: Session[]; entries?: NativeEntry[]; own?: SessionId[]; native?: Register } = {}) {
  const { appData } = memoryAppData()
  const parts: ExtensionApiParts = {
    registry: {
      environmentOf: () => null,
      focusedPage: () => window,
      environmentPages: () => [
        { environment: { name: 'repo', path: root }, page: window },
        { environment: { name: 'fremd', path: other }, page: fakePage(2) }
      ]
    },
    files: memoryFiles({}),
    sessions: {
      environmentList: vi.fn(async (at) => ({ revision: 1, sessions: at === root ? cliSessions : [] })),
      native,
      ownSessions: async () => new Set(own)
    },
    tickets: { read: vi.fn(async () => []), write: vi.fn(async () => ({ kind: 'changed' as const })) },
    templates: vi.fn(async () => []),
    git: { state: vi.fn() },
    commands: { run: vi.fn() },
    extensionProfile: jsonExtensions(appData, { error: () => {} }),
    log: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
  }
  const route = routeHarness<Connection>((router) => routeExtensionApi(router, parts))
  const list = async (environment = root) => {
    const listed = await route.call(extensionApi.sessions, { environment }, host)
    if (!('sessions' in listed)) throw new Error(listed.reason)
    return listed.sessions
  }
  return { list }
}

describe('sessions.list mit nativen Sessions (session-ereignisse/07)', () => {
  it('führt native Sessions beider Anbieter je Umgebung; eine Session einer anderen Umgebung fehlt (Q12)', async () => {
    const { list } = setup({
      entries: [
        nativeEntry({ sessionId: CLAUDE, environment: root }),
        nativeEntry({ sessionId: CODEX, environment: root, provider: 'codex' }),
        nativeEntry({ sessionId: FOREIGN, environment: other, provider: 'codex' })
      ]
    })
    expect((await list()).map(({ id, kind, provider }) => [id, kind, provider]).toSorted()).toEqual([
      [CLAUDE, 'native', 'claude'],
      [CODEX, 'native', 'codex']
    ])
    expect((await list(other)).map(({ id }) => id)).toEqual([FOREIGN])
  })

  it('jeder Eintrag trägt kind und provider; CLI-Einträge immer provider claude (Q14)', async () => {
    const { list } = setup({
      cliSessions: [cli(sid('c1'), { status: 'running', title: 'CLI' })],
      entries: [nativeEntry({ sessionId: CODEX, environment: root, provider: 'codex' })]
    })
    expect(await list()).toEqual([
      { id: sid('c1'), kind: 'cli', provider: 'claude', status: 'running', title: 'CLI' },
      { id: CODEX, kind: 'native', provider: 'codex', status: 'free' }
    ])
  })

  it.each([
    { phase: 'free', expected: 'free' },
    { phase: 'active', expected: 'running' },
    { phase: 'active-pending', expected: 'needs-you' },
    { phase: 'ended', expected: 'ended' },
    { phase: 'ended-unknown', expected: 'unknown' }
  ] as const)('Status $phase heißt $expected, wie in der Liste der App (Q13)', async ({ phase, expected }) => {
    const entry = nativeEntry({ sessionId: CLAUDE, environment: root })
    const base = entry.conversation.snapshot
    const active = { ...base, phase: 'active' as const, config: runConfig, runId, pending: [] }
    const request = { requestId: 'q', actionId: 'a', kind: 'question', subject: 'Weiter?' }
    entry.conversation.snapshot =
      phase === 'active'
        ? active
        : phase === 'active-pending'
          ? { ...active, pending: [request as never] }
          : phase === 'ended'
            ? { ...base, phase: 'ended' }
            : phase === 'ended-unknown'
              ? { ...base, phase: 'ended', lastRun: { runId, config: runConfig, result: { kind: 'unknown' } } }
              : base
    const { list } = setup({ entries: [entry] })
    expect((await list()).map(({ status }) => status)).toEqual([expected])
  })

  it('native Einträge tragen title; archivierte native Sessions fehlen (Q17)', async () => {
    const open = nativeEntry({ sessionId: CLAUDE, environment: root })
    open.title = 'Umbau'
    const archived = nativeEntry({ sessionId: CODEX, environment: root, provider: 'codex' })
    archived.title = 'Weggelegt'
    const { list } = setup({ native: withArchived(nativeRegister([open, archived]), CODEX) })
    expect(await list()).toEqual([{ id: CLAUDE, kind: 'native', provider: 'claude', status: 'free', title: 'Umbau' }])
  })

  it.each([
    { result: { kind: 'completed' }, lastRun: { result: 'completed' } },
    { result: { kind: 'interrupted' }, lastRun: { result: 'interrupted' } },
    { result: { kind: 'unknown' }, lastRun: { result: 'unknown' } },
    { result: { kind: 'failed', reason: 'connection-lost' }, lastRun: { result: 'failed', reason: 'connection-lost' } }
  ] as const)('lastRun $lastRun.result, Grund nur bei failed (Q15)', async ({ result, lastRun }) => {
    const entry = nativeEntry({ sessionId: CLAUDE, environment: root })
    entry.conversation.snapshot = { ...entry.conversation.snapshot, lastRun: { runId, config: runConfig, result } }
    const { list } = setup({ entries: [entry] })
    const [listed] = await list()
    expect(listed).toMatchObject({ kind: 'native', lastRun })
    expect(Object.keys((listed as Extract<SessionInfo, { kind: 'native' }>).lastRun ?? {})).toEqual(
      Object.keys(lastRun)
    )
  })

  it('ohne Lauf kein lastRun; kein Inhalt, keine Zahl in einem Eintrag (Q15, ADR 0027)', async () => {
    const { list } = setup({ entries: [nativeEntry({ sessionId: CLAUDE, environment: root })] })
    const [listed] = await list()
    expect(listed).toEqual({ id: CLAUDE, kind: 'native', provider: 'claude', status: 'free' })
  })

  it('Sessions einer Erweiterung bleiben verborgen, native wie CLI (Q16)', async () => {
    const { list } = setup({
      cliSessions: [cli(sid('c1'))],
      entries: [
        nativeEntry({ sessionId: INBOX, environment: root }),
        nativeEntry({ sessionId: CLAUDE, environment: root })
      ],
      own: [INBOX, sid('c1')]
    })
    expect((await list()).map(({ id }) => id)).toEqual([CLAUDE])
  })

  it('eine native Claude-Kennung, die auch claude agents listet, steht genau einmal da, als native (Q11)', async () => {
    const { list } = setup({
      cliSessions: [cli(CLAUDE, { status: 'running' })],
      entries: [nativeEntry({ sessionId: CLAUDE, environment: root })]
    })
    expect(await list()).toEqual([{ id: CLAUDE, kind: 'native', provider: 'claude', status: 'free' }])
  })

  it('mit leerem Register nur die CLI-Sessions', async () => {
    const { list } = setup({ cliSessions: [cli(sid('c1'))] })
    expect(await list()).toEqual([{ id: sid('c1'), kind: 'cli', provider: 'claude', status: 'unknown' }])
  })

  it('ohne lesbares Register (storage) nur die CLI-Sessions, kein Fehler', async () => {
    const overview = nativeOverview(
      () => ({ reason: 'storage' }),
      () => ({ value: true })
    )
    const native: Register = { overview, list: () => ({ reason: 'storage' }) }
    const { list } = setup({ cliSessions: [cli(sid('c1'))], native })
    expect(await list()).toEqual([{ id: sid('c1'), kind: 'cli', provider: 'claude', status: 'unknown' }])
  })
})
