/**
 * Der Startdienst eines Kontos (mehrere-konten/04): Ordner als Eintrag des Katalogs, das erste Konto unverändert, und
 * was vor dem Start gegen das Konto spricht, gelesen in der Umgebung, die der Start bekommt (D14).
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { accountCalls, claudeAccounts } from '@src/main/adapters/claude-account'
import { claudeAccountId } from '@src/main/adapters/claude-account/account-id'
import { claudeCli } from '@src/main/adapters/claude-cli'
import type { AccountGate, AgentCli } from '@src/main/ports/agent-cli'
import type { StoredOverrides } from '@src/shared/cli-calls/types'
import { launchCliCalls, terminalCommand } from '@tests/fakes/cli-calls'
import { sid } from '@tests/fakes/session-id'

const signedIn = { loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' }
const known = { ...signedIn, email: 'a@example.invalid', orgId: 'org' }
const work = { folder: '/konten/arbeit', inherited: false }
const first = { folder: '/home/a/.claude', inherited: true }

/** `answer`: was `claude auth status` in der Umgebung des Aufrufs sagt. */
function harness(
  access: ReturnType<AccountGate['accessOf']>,
  answer: object = known,
  stored?: StoredOverrides,
  single = false
) {
  const state = { access, open: true }
  const admit = vi.fn<AccountGate['admit']>(() => undefined)
  const cli = {
    spawn: vi.fn<AgentCli['spawn']>(async () => ({ exitCode: 0, stderr: '' })),
    run: vi.fn<NonNullable<AgentCli['run']>>(async ({ args }) => ({
      stdout: args.includes('auth') ? JSON.stringify(answer) : 'backgrounded · 0b2bcfa8',
      stderr: '',
      exitCode: 0
    })),
    terminal: vi.fn<NonNullable<AgentCli['terminal']>>(() => ({ file: 'claude', args: [], env: {}, startMarker: null }))
  }
  const calls = accountCalls(
    launchCliCalls(cli, stored),
    { accessOf: () => state.access, admit, readable: () => single || (() => true), reachable: async () => state.open },
    'claude:arbeit'
  )
  return { state, calls, cli, admit }
}

describe('Ordner des Kontos', () => {
  const auth = { values: { auth: 'present' } } as const
  const all = async ({ calls }: ReturnType<typeof harness>) => [
    await calls.start('claude.probe', auth, { deadline: 1, signal: AbortSignal.timeout(1) }, () => {}),
    await calls.run('claude.sessions', auth),
    await terminalCommand(calls, {
      values: { attach: { value: ['0b2bcfa8'] } },
      input: { kind: 'argument', value: '' }
    })
  ]
  const envs = ({ cli }: ReturnType<typeof harness>) =>
    [cli.spawn, cli.run, cli.terminal].map((mock) => mock.mock.lastCall?.[0].env)

  it('ein weiteres Konto bekommt seinen Ordner auf jedem Startweg', async () => {
    const parts = harness(work)
    await all(parts)
    const env = { CLAUDE_CONFIG_DIR: '/konten/arbeit' }
    expect(envs(parts)).toEqual([env, env, env])
  })

  it('das erste Konto erbt die Umgebung unverändert', async () => {
    const parts = harness(first)
    await all(parts)
    expect(envs(parts)).toEqual([{}, {}, {}])
  })

  it('ein entferntes Konto startet nichts, auch nicht im ersten', async () => {
    const parts = harness(work)
    parts.state.access = undefined
    const missing = { reason: 'account-missing' }
    expect(await all(parts)).toEqual([missing, missing, missing])
    for (const mock of [parts.cli.spawn, parts.cli.run, parts.cli.terminal]) expect(mock).not.toHaveBeenCalled()
  })
})

describe('Prüfung vor dem Start', () => {
  afterEach(() => vi.useRealTimers())
  const input = { folder: '' }
  const alone = { folder: '', unattended: { autoHidden: false } }
  const session = sid('b0cd45e0-0e91-4775-ac6e-a02cfaec1cb4')
  type Parts = ReturnType<typeof harness>
  const byUser = {
    Hintergrund: ({ calls }: Parts) => claudeCli(calls).startInBackground(input, '/projekt'),
    Fortsetzen: ({ calls }: Parts) => claudeCli(calls).resumeInBackground(session, '/projekt'),
    'Terminal und Wecken': async ({ calls }: Parts) => {
      const failure = await calls.checkStart?.({ path: 'claude.terminal', cwd: '/projekt' })
      return failure ? { ok: false, failure } : { ok: true }
    }
  }
  const unattended = ({ calls }: Parts) => claudeCli(calls).startInBackground(alone, '/projekt')
  const ways = Object.entries({ ...byUser, Autopilot: unattended })
  const probes = ({ cli }: Parts) => cli.run.mock.calls.filter(([{ args }]) => args.includes('auth')).length

  it.each([
    ['claude.background', input],
    ['claude.autopilot', alone]
  ])('%s: liest mit der Umgebung und dem Ordner des Starts und ohne --setting-sources', async (path, start) => {
    const stored: StoredOverrides = (asked) =>
      asked === path ? { env: [{ name: 'ANTHROPIC_BASE_URL', value: 'http://127.0.0.1:1' }] } : {}
    const { calls, cli } = harness(work, known, stored)
    expect((await claudeCli(calls).startInBackground(start, '/projekt')).ok).toBe(true)
    const [[probe, probeOptions], [run, runOptions]] = cli.run.mock.calls as [never, never] as [
      [{ args: string[]; env: object }, { cwd: string }],
      [{ args: string[]; env: object }, { cwd: string }]
    ]
    expect(probe.args).toEqual(['auth', 'status', '--json'])
    expect(run.args).toContain('--bg')
    expect(probe.env).toEqual(run.env)
    expect(probe.env).toEqual({ CLAUDE_CONFIG_DIR: '/konten/arbeit', ANTHROPIC_BASE_URL: 'http://127.0.0.1:1' })
    expect([probeOptions.cwd, runOptions.cwd]).toEqual(['/projekt', '/projekt'])
  })

  it('gibt dem Konto die gehashte Kennung, nie die Adresse', async () => {
    const parts = harness(work)
    expect(await byUser.Hintergrund(parts)).toMatchObject({ ok: true })
    expect(parts.admit).toHaveBeenCalledExactlyOnceWith('claude:arbeit', { accountId: claudeAccountId(known) })
    expect(claudeAccountId(known)).toMatch(/^[a-f0-9]{64}$/)
  })

  const kinds: [string, object][] = [
    ['API-Schlüssel', { ...signedIn, authMethod: 'api_key', apiKeySource: 'ANTHROPIC_API_KEY' }],
    ['apiKeyHelper', { ...signedIn, authMethod: 'api_key_helper' }],
    ['OAuth-Token', { ...signedIn, authMethod: 'oauth_token' }],
    ['Bedrock', { loggedIn: true, authMethod: 'third_party', apiProvider: 'bedrock' }],
    ['Vertex', { loggedIn: true, authMethod: 'third_party', apiProvider: 'vertex' }],
    ['Console', { ...signedIn, subscriptionType: null }]
  ]
  it.each(kinds.flatMap(([kind, answer]) => ways.map(([way, start]) => ({ kind, way, answer, start }))))(
    '$kind startet: $way (D14)',
    async ({ answer, start }) => {
      for (const access of [first, work]) {
        const parts = harness(access, answer)
        expect(await start(parts)).toMatchObject({ ok: true })
        // Ein Schlüssel der Shell kann die Anmeldung des Ordners überdecken: Die hinterlegte Kennung bleibt.
        expect(parts.admit).toHaveBeenCalledExactlyOnceWith('claude:arbeit', undefined)
      }
    }
  )

  it.each(ways)('unlesbare Anmeldung hält nichts auf und ändert nichts Hinterlegtes: %s', async (_way, start) => {
    const parts = harness(work, {})
    expect(await start(parts)).toMatchObject({ ok: true })
    expect(parts.admit).toHaveBeenCalledExactlyOnceWith('claude:arbeit', undefined)
  })

  it.each(Object.entries(byUser))('abgemeldet startet der Nutzer trotzdem: %s', async (_way, start) => {
    expect(await start(harness(work, { loggedIn: false }))).toMatchObject({ ok: true })
  })

  it('abgemeldet startet ohne Nutzer nichts, auch bei nur einem Konto', async () => {
    for (const single of [true, false]) {
      const parts = harness(first, { loggedIn: false }, undefined, single)
      expect(await unattended(parts)).toMatchObject({ ok: false, failure: { kind: 'signed-out' } })
      expect(parts.cli.run).toHaveBeenCalledOnce()
    }
  })

  it.each(ways)('ein doppeltes Konto startet nicht: %s', async (_way, start) => {
    const parts = harness(work)
    parts.admit.mockReturnValue('account-duplicate')
    expect(await start(parts)).toMatchObject({ ok: false, failure: { kind: 'account-duplicate' } })
    expect(parts.cli.run).toHaveBeenCalledOnce()
  })

  it.each(ways)('ein entferntes Konto startet nicht und fragt nichts: %s', async (_way, start) => {
    const parts = harness(undefined)
    parts.admit.mockReturnValue('account-missing')
    expect(await start(parts)).toMatchObject({ ok: false, failure: { kind: 'account-missing' } })
    expect(parts.cli.run).not.toHaveBeenCalled()
  })

  it.each(ways)('ein Konto mit unerreichbarem Ordner startet nicht (mehrere-konten/08): %s', async (_way, start) => {
    const parts = harness(work)
    parts.state.open = false
    expect(await start(parts)).toMatchObject({ ok: false, failure: { kind: 'account-unreachable' } })
    expect(parts.cli.run).not.toHaveBeenCalled()
  })

  it('auch Chat, Turn und Terminal beginnen dort nichts; die Liste der Sessions liest weiter', async () => {
    const { state, calls, cli } = harness(work)
    state.open = false
    const auth = { values: { auth: 'present' } } as const
    const options = { deadline: Date.now() + 1000, signal: AbortSignal.timeout(1000) }
    expect(await calls.start('claude.probe', auth, options, () => {})).toEqual({ reason: 'account-unreachable' })
    expect(await calls.prepare('claude.terminal', { values: {} })).toEqual({ reason: 'account-unreachable' })
    expect(cli.spawn).not.toHaveBeenCalled()
    expect(await calls.run('claude.sessions', auth)).toMatchObject({ exitCode: 0 })
  })

  it('mit nur einem Konto fragt ein Start des Nutzers nichts ab', async () => {
    for (const start of Object.values(byUser)) {
      const parts = harness(first, known, undefined, true)
      expect(await start(parts)).toMatchObject({ ok: true })
      expect(probes(parts)).toBe(0)
    }
  })

  it.each([
    ['Nutzer', byUser.Hintergrund, 3_000],
    ['Autopilot', unattended, 15_000]
  ])('ohne Antwort startet %s nach der Frist', async (_who, start, limit) => {
    vi.useFakeTimers()
    const parts = harness(work)
    parts.cli.run.mockReturnValueOnce(new Promise(() => {}))
    const result = start(parts)
    await vi.advanceTimersByTimeAsync(limit - 1)
    expect(parts.cli.run).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(1)
    expect(await result).toMatchObject({ ok: true })
  })
})

describe('Anmeldung für den Kontozustand (mehrere-konten/06)', () => {
  /** `chat`: die gefilterte Umgebung, `shell`: die der Login-Shell; `undefined`: keine lesbare Antwort. */
  async function state(access: typeof first, chat: object | undefined, shell?: object) {
    const spawn = vi.fn<AgentCli['spawn']>(async (_plan, _options, stdout) => {
      if (!chat) return { reason: 'unsupported' }
      stdout(JSON.stringify(chat))
      return { exitCode: 0, stderr: '' }
    })
    const run = vi.fn<NonNullable<AgentCli['run']>>(async () => {
      if (!shell) throw new Error('fehlt')
      return { stdout: JSON.stringify(shell), stderr: '', exitCode: 0 }
    })
    const admit = vi.fn<AccountGate['admit']>(() => undefined)
    const accounts = claudeAccounts()
    accounts.bind({ accessOf: () => access, admit, readable: () => true, reachable: async () => true })
    const read = await accounts.signIn(launchCliCalls({ spawn, run }), 'claude:arbeit')
    return { read, run, spawn, admit }
  }
  const out = { loggedIn: false }

  it('liest sie im Ordner des Kontos und gibt dem Register die Kennung', async () => {
    const { read, run, spawn, admit } = await state(work, known)
    expect(read).toBe('signed-in')
    expect(spawn.mock.lastCall?.[0].env).toEqual({ CLAUDE_CONFIG_DIR: '/konten/arbeit' })
    expect(admit).toHaveBeenCalledWith('claude:arbeit', { accountId: claudeAccountId(known) })
    expect(run).not.toHaveBeenCalled()
  })

  it('ein Schlüssel der Shell meldet nur das erste Konto an, denn nur es erbt die Umgebung (D12)', async () => {
    expect((await state(first, out, signedIn)).read).toBe('signed-in')
    expect((await state(first, out, out)).read).toBe('signed-out')
    expect((await state(first, out)).read).toBe('signed-out')
    const further = await state(work, out, signedIn)
    expect(further.read).toBe('signed-out')
    expect(further.run).not.toHaveBeenCalled()
  })

  it('startet die CLI nur über die Shell, zählt deren Antwort; ohne lesbare Antwort bleibt es offen', async () => {
    expect((await state(work, undefined, known)).read).toBe('signed-in')
    expect((await state(work, undefined)).read).toBeUndefined()
    expect((await state(work, undefined, { fremd: 1 })).read).toBeUndefined()
  })
})

it('vor dem Register gibt es nur das erste Konto', () => {
  const accounts = claudeAccounts()
  const plain = launchCliCalls({ spawn: vi.fn() })
  expect(accounts.calls(plain, 'claude').admit?.({})).toBeUndefined()
  expect(accounts.calls(plain, 'claude:arbeit').admit?.({})).toBe('account-missing')
  accounts.bind({
    accessOf: () => first,
    admit: () => 'account-duplicate',
    readable: () => true,
    reachable: async () => true
  })
  expect(accounts.calls(plain, 'claude').admit?.({})).toBe('account-duplicate')
})

it('nennt dem Chat eine Kennung je Instanz und Ordner und die hinterlegte, nie den Ordner im Klartext', () => {
  const idsOf = (id: string, folder: string, accountId?: string) =>
    accountCalls(
      launchCliCalls({ spawn: vi.fn() }),
      {
        accessOf: () => ({ folder, inherited: false, ...(accountId && { accountId }) }),
        admit: () => undefined,
        readable: () => true,
        reachable: async () => true
      },
      id
    ).accountIds?.()
  const own = idsOf('claude:a', '/a')?.own
  expect(own).toMatch(/^[a-f0-9]{64}$/)
  expect(idsOf('claude:a', '/a', 'x')).toEqual({ own, known: 'x' })
  expect(new Set([own, idsOf('claude:b', '/a')?.own, idsOf('claude:a', '/b')?.own]).size).toBe(3)
})
