/**
 * An- und Abmelden über die Route (mehrere-konten/07), mit dem echten Zusammenbau der Konten, dem echten Lebenszyklus
 * der Terminals und dem echten Protokoll; nur Dateien, CLI und PTY sind Ersatz.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { claudeAccounts } from '@src/main/adapters/claude-account'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { composeAccounts } from '@src/main/app/account-parts'
import { folderLog } from '@src/main/diagnostics'
import { routeAccounts } from '@src/main/ipc/routes/accounts'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { APP_FILES } from '@src/main/ports/app-data'
import { createTerminals } from '@src/main/terminal/terminals'
import type { AccountView } from '@src/shared/accounts/account'
import { accounts as contract } from '@src/shared/contract/accounts'
import { terminal as terminalContract } from '@src/shared/contract/terminal'
import type { Session } from '@src/shared/session'
import { memoryAccountFolders } from '@tests/fakes/account-folders'
import { memoryAppData } from '@tests/fakes/app-data'
import { authHelp, loginHelp } from '@tests/fakes/claude-auth-help'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { fakePage, type FakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import { routeHarness } from '@tests/support/route-harness'

const FIRST = '/home/a/.claude'
const WORK = '/home/a/.claude-arbeit'
const SECRETS = ['GEHEIM-AUSGABE', 'GEHEIM-CODE', 'privat@example.invalid', 'arbeit@example.invalid']
const connection = '6f1d1c55-3c3e-4a1e-9a43-1f0f6d2b7c11'
const size = { cols: 80, rows: 24 }

let stream: MockInstance<typeof console.log>
beforeEach(() => (stream = vi.spyOn(console, 'log').mockImplementation(() => {})))
afterEach(() => void vi.restoreAllMocks())

async function setup() {
  /** Je Ordner die E-Mail der Anmeldung; ohne Eintrag abgemeldet. */
  const signedIn = new Map([[FIRST, 'privat@example.invalid']])
  const status = (env: Readonly<Record<string, string>> = {}) => {
    const email = signedIn.get(env['CLAUDE_CONFIG_DIR'] ?? FIRST)
    return JSON.stringify(
      email
        ? { loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty', email, orgId: 'o' }
        : { loggedIn: false }
    )
  }
  const claudeCalls = cliCallsOn({
    printClaude: async (_args: unknown, options: { env?: Record<string, string> }, stdout: (text: string) => void) => {
      stdout(status(options.env))
      return { exitCode: 0, stderr: '' }
    },
    runClaude: async (args: readonly string[], options?: { env?: Record<string, string> }) => ({
      exitCode: 0,
      stderr: '',
      stdout: !args.includes('--help') ? status(options?.env) : args.includes('login') ? loginHelp() : authHelp()
    }),
    claudeTerminal: (args: readonly string[]) => ({ file: 'claude', args: [...args], env: {}, startMarker: null })
  } as never)
  const log = folderLog(undefined)
  const data = memoryAppData()
  const live: Session[] = []
  /** Was `claude agents` je Konto nennt, auch aus fremden Terminals; `undefined`: nicht lesbar. */
  const agents = new Map<string, { sessionId: string }[] | undefined>()
  const listAgents = async (id: string) =>
    agents.has(id) && !agents.get(id)
      ? { ok: false, failure: { kind: 'cli-failed', message: '' } }
      : { ok: true, value: agents.get(id) ?? [] }
  const { accounts } = composeAccounts(
    {
      platform: { id: 'linux', claudeDir: () => FIRST } as never,
      accountFolders: memoryAccountFolders([WORK]).folders,
      claudeCalls,
      accounts: claudeAccounts(),
      policy: { accountStop: () => undefined },
      preferences: { defaultAccount: () => undefined },
      log,
      providers: {
        targets: () => [],
        accounts: { sync: vi.fn(), agentOf: (id: string) => ({ sessions: { listAgents: () => listAgents(id) } }) },
        quota: { forget: vi.fn(), limitOf: () => undefined, onRead: () => {} }
      } as never
    },
    { accounts: storedFile(data.appData, APP_FILES.accounts) },
    () => ({
      registry: { environmentPages: () => [{ environment: { path: '/repo' } }] as never },
      sessions: { environmentSessions: async () => live },
      nativeSessions: {
        overview: { list: () => ({ revision: 1, sessions: [] }), active: () => [], loginChanged() {} }
      },
      terminals: { shellsOf: () => [] },
      turnsOf: () => 0
    })
  )
  const added = await accounts.add({ provider: 'claude', name: 'Arbeit', folder: WORK, create: false })
  if ('reason' in added) throw new Error(added.reason)
  const ptys = fakePtyPort({ onKill: (pty) => pty.exit({ code: 1 }) })
  const scopes = createConnectionScopes(vi.fn())
  const terminals = createTerminals({
    attachSession: () => ({ file: '', args: [], env: {}, startMarker: null }),
    pty: ptys.port,
    log,
    scopeOf: scopes.scopeOf
  })
  const page = fakePage(1)
  const harness = routeHarness((router) =>
    routeAccounts(
      router,
      accounts,
      { pages: () => [page] },
      { chooseFolder: vi.fn() },
      { pty: ptys.port, log, terminals, scopeOf: scopes.scopeOf }
    )
  )
  const spawn = vi.spyOn(ptys.port, 'spawn')
  const login = (id: AccountView['id'], action: 'sign-in' | 'sign-out', method?: 'subscription' | 'console') =>
    harness.call(contract.login, { id, action, ...(method && { method }), size, connection }, page)
  const started = async (count = 1) => {
    await vi.waitFor(() => expect(spawn).toHaveBeenCalledTimes(count))
    return ptys.last()
  }
  const stateOf = (id: string) => accounts.list().find((account) => account.id === id)?.state
  const [first] = accounts.list()
  return {
    signedIn,
    live,
    agents,
    data,
    harness,
    page,
    scopes,
    terminals,
    spawn,
    login,
    started,
    stateOf,
    first: first!,
    work: added.account
  }
}

/** Was die Seite über einen Kanal bekam. */
const sentTo = (page: FakePage, channel: string) =>
  page.send.mock.calls.filter(([name]) => name === channel).map(([, value]) => value)

describe('Anmelden im Terminal', () => {
  it('startet den Befehl im Ordner des Kontos; das erste Konto bekommt keinen CLAUDE_CONFIG_DIR (D12)', async () => {
    const { harness, page, login, started, work, first } = await setup()
    expect(await harness.call(contract.loginOptions, { id: work.id }, page)).toEqual({
      methods: ['subscription', 'console'],
      signOut: true
    })
    const own = login(work.id, 'sign-in', 'console')
    const pty = await started()
    expect(pty.request.args).toEqual(['auth', 'login', '--console'])
    expect(pty.request.env).toMatchObject({ CLAUDE_CONFIG_DIR: WORK })
    pty.exit({ code: 0 })
    await own
    const inherited = login(first.id, 'sign-in', 'subscription')
    const next = await started(2)
    expect(next.request.args).toEqual(['auth', 'login'])
    expect(next.request.env['CLAUDE_CONFIG_DIR']).toBe(process.env['CLAUDE_CONFIG_DIR'])
    next.exit({ code: 0 })
    await inherited
  })

  it('liest nach dem Ende den Zustand, merkt sich die neue Kennung und meldet die Liste', async () => {
    const { signedIn, data, page, login, started, stateOf, work } = await setup()
    const done = login(work.id, 'sign-in')
    const pty = await started()
    const saved = () => JSON.stringify([...data.files])
    expect(saved()).not.toContain('accountId')
    signedIn.set(WORK, 'arbeit@example.invalid')
    pty.exit({ code: 0 })
    expect(await done).toEqual({ done: true, state: { kind: 'signed-in' } })
    expect(stateOf(work.id)).toEqual({ kind: 'signed-in' })
    expect(sentTo(page, contract.changed.channel).at(-1)).toContainEqual(
      expect.objectContaining({ id: work.id, state: { kind: 'signed-in' } })
    )
    // Gespeichert ist die neue Kennung nur als Hash.
    expect(saved()).toMatch(/"accountId":"[0-9a-f]{64}"/)
    expect(saved()).not.toContain('example.invalid')
  })

  it('zeigt „doppelt“, wenn ein anderes Konto mit derselben Anmeldung da ist', async () => {
    const { signedIn, login, started, work, first } = await setup()
    // Die Kennung des ersten Kontos ist bekannt, sobald sein Zustand gelesen ist.
    const known = login(first.id, 'sign-in')
    ;(await started()).exit({ code: 0 })
    await known
    const done = login(work.id, 'sign-in')
    const pty = await started(2)
    signedIn.set(WORK, 'privat@example.invalid')
    pty.exit({ code: 0 })
    expect(await done).toMatchObject({ done: true, state: { kind: 'duplicate' } })
  })
})

describe('Abmelden', () => {
  it('startet nichts, solange eine Session des Kontos läuft, danach `claude auth logout`', async () => {
    const { signedIn, live, spawn, login, started, work } = await setup()
    signedIn.set(WORK, 'arbeit@example.invalid')
    live.push({ id: 'a', providerId: work.id, location: 'terminal' } as unknown as Session)
    expect(await login(work.id, 'sign-out')).toEqual({ reason: 'sessions-running', running: 1 })
    expect(spawn).not.toHaveBeenCalled()
    live.length = 0
    const done = login(work.id, 'sign-out')
    const pty = await started()
    expect(pty.request.args).toEqual(['auth', 'logout'])
    signedIn.delete(WORK)
    pty.exit({ code: 0 })
    expect(await done).toEqual({ done: true, state: { kind: 'signed-out' } })
  })

  it('fragt auch beim ersten Konto die CLI nach Sessions in fremden Terminals und anderen Ordnern (D9)', async () => {
    const { agents, spawn, login, first } = await setup()
    agents.set(first.id, [{ sessionId: 'anderswo' }])
    expect(await login(first.id, 'sign-out')).toEqual({ reason: 'sessions-running', running: 1 })
    agents.set(first.id, undefined)
    expect(await login(first.id, 'sign-out')).toEqual({ reason: 'sessions-unknown' })
    expect(spawn).not.toHaveBeenCalled()
  })
})

describe('Ausgabe und Fenster', () => {
  // Kritisch (Kriterium 5): Die CLI kann Codes und Kennungen zeigen, der Nutzer tippt welche ein.
  it('was im Terminal steht, geht nur ans Fenster, nie ins Protokoll, in die Antwort oder in eine Datei', async () => {
    const { data, page, terminals, login, started, work } = await setup()
    const done = login(work.id, 'sign-in')
    const pty = await started()
    pty.output('GEHEIM-AUSGABE privat@example.invalid')
    const [opened] = sentTo(page, terminalContract.opened.channel) as { terminalId: string; connection: string }[]
    expect(opened).toMatchObject({ kind: 'start', connection })
    terminals.write({ terminalId: opened!.terminalId as never }, 'GEHEIM-CODE\r', page)
    expect(pty.written).toEqual(['GEHEIM-CODE\r'])
    pty.exit({ code: 0 })
    const answer = await done
    expect(JSON.stringify(sentTo(page, terminalContract.data.channel))).toContain('GEHEIM-AUSGABE')
    const written = stream.mock.calls.map((call) => call.map(String).join(' ')).join('\n')
    expect(written).toContain('terminal.start')
    const stored = JSON.stringify([...data.files])
    expect(stored).toContain(WORK)
    for (const secret of SECRETS)
      for (const place of [
        written,
        stored,
        JSON.stringify(answer),
        JSON.stringify(sentTo(page, contract.changed.channel))
      ])
        expect(place).not.toContain(secret)
  })

  it('endet mit dem Schließen im Fenster, auch bevor der Befehl startet', async () => {
    const { harness, page, spawn, login, started, work } = await setup()
    const early = login(work.id, 'sign-in')
    harness.send(contract.closeLogin, { connection }, page)
    expect(await early).toEqual({ reason: 'cancelled' })
    expect(spawn).not.toHaveBeenCalled()
    const late = login(work.id, 'sign-in')
    await started()
    harness.send(contract.closeLogin, { connection }, page)
    expect(await late).toMatchObject({ done: false })
  })

  it('endet beim Neuladen und startet nicht wieder', async () => {
    const { page, scopes, spawn, login, started, work } = await setup()
    const open = login(work.id, 'sign-in')
    const pty = await started()
    scopes.endScopeOf(page, 'reload')
    expect(await open).toMatchObject({ done: false })
    expect(pty.exited).toBe(true)
    // Neu geladen, während die Hilfe der CLI noch gelesen wird: Für die alte Seite startet nichts.
    const waiting = login(work.id, 'sign-in')
    scopes.endScopeOf(page, 'reload')
    expect(await waiting).toEqual({ reason: 'cancelled' })
    expect(spawn).toHaveBeenCalledOnce()
  })
})
