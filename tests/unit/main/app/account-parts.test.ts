import { describe, expect, it, vi } from 'vitest'
import { claudeAccounts } from '@src/main/adapters/claude-account'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { composeAccounts, runningSessions } from '@src/main/app/account-parts'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { absolutePath, type SessionId } from '@src/shared/brands'
import type { AccountLimit } from '@src/shared/provider-quota'
import type { Session } from '@src/shared/session'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryAccountFolders } from '@tests/fakes/account-folders'
import { sid } from '@tests/fakes/session-id'

const root = absolutePath('/repo')
const session = (id: string, providerId: string, location: Session['location']) =>
  ({ id: sid(id), providerId, location }) as Session

/** `elsewhere`: arbeitende Chats aus Ordnern ohne Fenster; `turns`: Läufe ohne Session, etwa der Inbox. */
function known(native: Session[], cli: Session[], unavailable = false, elsewhere: SessionId[] = [], turns = 0) {
  const chats = () => [...native.filter(({ status }) => status === 'running').map(({ id }) => id), ...elsewhere]
  return {
    // Dieselbe Umgebung in zwei Fenstern zählt einmal.
    registry: { environmentPages: () => [1, 2].map(() => ({ environment: { path: root } })) as never },
    sessions: { environmentSessions: vi.fn(async () => cli) },
    nativeSessions: {
      overview: {
        list: () => ({ revision: 1, sessions: native, ...(unavailable && { unavailable: true as const }) }),
        active: () => (unavailable ? undefined : chats()),
        loginChanged: vi.fn()
      }
    },
    terminals: { shellsOf: () => [] },
    turnsOf: () => turns
  }
}

describe('Laufende Sessions eines Kontos', () => {
  it('zählt native und andere Sessions der Instanz, die laufen oder deren Ort unbekannt ist', async () => {
    const parts = known(
      [session('a', 'claude:x', undefined), session('b', 'claude:x', 'nowhere'), session('c', 'claude', undefined)],
      [session('d', 'claude:x', 'terminal'), session('e', 'claude:x', undefined)]
    )
    expect(await runningSessions('claude:x', parts)).toBe(3)
    expect(await runningSessions('claude:y', parts)).toBe(0)
  })

  it('zählt arbeitende Chats auch ohne Fenster und Läufe ohne Session, einen ruhenden Chat nicht', async () => {
    const idle = { ...session('a', 'claude:x', 'app'), status: 'free' } as Session
    expect(await runningSessions('claude:x', known([idle], []))).toBe(0)
    const working = { ...idle, status: 'running' } as Session
    expect(await runningSessions('claude:x', known([working], [], false, [sid('b')], 2))).toBe(4)
  })

  it('zählt mit, was die CLI des Kontos in nicht offenen Ordnern und fremden Terminals kennt (mehrere-konten/03)', async () => {
    const parts = known([], [session('d', 'claude', 'nowhere')])
    const agents = async () => ({ ok: true as const, value: [{ sessionId: sid('anderswo') }] })
    expect(await runningSessions('claude:x', parts, agents)).toBe(1)
    const failed = async () => ({ ok: false as const, failure: { kind: 'cli-failed' as const, message: '' } })
    expect(await runningSessions('claude:x', parts, failed)).toBeUndefined()
    // Ohne Bausteine des Kontos fragt niemand: Das heißt nicht „keine“.
    expect(await runningSessions('claude:x', parts, () => undefined)).toBeUndefined()
  })

  it('zählt eine Session nur im Konto, dem sie gehört, und mit eigenem Namen nicht doppelt (D5)', async () => {
    const shown = { ...session('a-x', 'claude', 'background'), account: 'claude:x' }
    const localId = (account: string, id: SessionId) => (account === 'claude:x' && id === sid('a') ? sid('a-x') : id)
    const parts = { ...known([], [shown]), localId }
    const agents = async () => ({ ok: true as const, value: [{ sessionId: sid('a') }] })
    expect(await runningSessions('claude:x', parts, agents)).toBe(1)
    expect(await runningSessions('claude', parts)).toBe(0)
  })

  it('weiß es nicht, wenn der native Verlauf nicht lesbar ist', async () => {
    expect(await runningSessions('claude:x', known([], [], true))).toBeUndefined()
  })
})

it('verbindet Plattform, Register der Anbieter und Sessions', async () => {
  const quota: { limit?: AccountLimit } = {}
  let quotaRead = () => {}
  const parts = {
    platform: { id: 'linux', claudeDir: () => '/home/a/.claude' } as never,
    accountFolders: memoryAccountFolders(['/home/a/.claude-x']).folders,
    claudeCalls: cliCallsOn({
      printClaude: async (_args, _options, stdout) => {
        stdout(JSON.stringify({ loggedIn: true }))
        return { exitCode: 0, stderr: '' }
      }
    }),
    accounts: claudeAccounts()
  }
  const providers = {
    targets: () => [{ instanceId: 'claude', kind: 'terminal' }] as never,
    accounts: {
      sync: vi.fn(),
      agentOf: () => ({ sessions: { listAgents: async () => ({ ok: true, value: [] }) } }) as never
    },
    quota: {
      forget: vi.fn(),
      limitOf: (): AccountLimit | undefined => quota.limit,
      onRead: (listener: () => void) => {
        quotaRead = listener
        return { dispose() {} }
      }
    }
  }
  const live: Session[] = []
  const preferences = { defaultAccount: () => undefined }
  const store = { accounts: storedFile(memoryAppData().appData, APP_FILES.accounts) }
  const log = { info: vi.fn(), warn: vi.fn() }
  const sessions = known(live, [])
  const { accounts } = composeAccounts(
    { ...parts, log, providers, preferences, policy: { accountStop: () => undefined } },
    store,
    () => sessions
  )
  const added = await accounts.add({ provider: 'claude', name: 'X', folder: '/home/a/.claude-x', create: false })
  if ('reason' in added) throw new Error(added.reason)
  expect(accounts.list().map(({ startable }) => startable)).toEqual([true, false, false])
  // Der Zustand kommt aus der CLI des Kontos und dem gelesenen Kontingent; gemeldet wird nur, was sich ändert.
  const heard: unknown[] = []
  accounts.onChanged((list) => heard.push(list.map(({ state }) => state?.kind)))
  await accounts.check()
  expect(heard.at(-1)).toEqual(['signed-in', 'signed-in', 'unreachable'])
  const before = heard.length
  quotaRead()
  expect(heard).toHaveLength(before)
  quota.limit = { until: 5 }
  quotaRead()
  expect(accounts.list()[0]?.state).toEqual({ kind: 'limited', until: 5 })
  expect(heard).toHaveLength(before + 1)
  live.push({ ...session('a', added.account.id, 'app'), status: 'running' } as Session)
  expect(await accounts.remove(added.account.id)).toEqual({ reason: 'sessions-running', running: 1 })
  // Der Startdienst je Konto fragt dasselbe Register: ein Wechsel der Anmeldung verwirft das Kontingent.
  const own = parts.accounts.calls(parts.claudeCalls, added.account.id)
  expect(own.admit?.({ accountId: 'a'.repeat(64) })).toBeUndefined()
  expect(providers.quota.forget).not.toHaveBeenCalled()
  expect(own.admit?.({ accountId: 'b'.repeat(64) })).toBeUndefined()
  expect(providers.quota.forget).toHaveBeenCalledExactlyOnceWith(added.account.id)
  // Auch ihr Limit hält keine Session mehr an (mehrere-konten/10).
  expect(sessions.nativeSessions.overview.loginChanged).toHaveBeenCalledExactlyOnceWith(added.account.id)
  expect(own.accountIds?.().known).toBe('b'.repeat(64))
})
