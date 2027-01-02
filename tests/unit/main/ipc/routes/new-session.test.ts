import { testPreparation } from '@tests/fakes/terminal-registry'
import { describe, expect, it, vi } from 'vitest'
import { newSession } from '@src/shared/contract/new-session'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { routeNewSession, type NewSessionRouteDependencies } from '@src/main/ipc/routes/new-session'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

it('verwendet für einen gewählten Commit die bestätigte Vorschau ohne Anbieter oder Sessionstart', async () => {
  const expected = { branch: 'minimap/neu', path: '/repo.worktrees/neu' }
  const input = { base: 'a'.repeat(40), short: 'abc1', expected }
  const create = vi.fn(async () => ({ ...expected, base: input.base }))
  const form = vi.fn(async () => ({ base: 'main', bases: ['main'], dirty: false, short: 'next' }))
  const dependencies = {
    registry: { environmentOf: () => ({ path: '/repo' }) },
    worktrees: { form, create }
  } as unknown as NewSessionRouteDependencies
  const route = routeHarness<Page>((router) => routeNewSession(router, dependencies))
  expect(await route.call(newSession.packageWorktree, input, fakePage(1))).toEqual({
    ok: true,
    ...expected,
    base: input.base
  })
  expect(create).toHaveBeenCalledWith('/repo', { kind: 'new', ...input })
})

it('fragt für den Dialog die Worktrees der Umgebung des Fensters, mit dem Ticket (worktree-management/04)', async () => {
  const form = vi.fn(async () => ({
    base: 'main',
    bases: ['main'],
    dirty: true,
    short: '7f3a',
    names: { name: 'board-12', branch: 'minimap/board/12-karte', path: '/repo.worktrees/board-12' }
  }))
  const dependencies = {
    registry: { environmentOf: () => ({ path: '/repo' }) },
    worktrees: { form, expectsSetup: async () => false, rootsOf: () => [], create: vi.fn() }
  } as unknown as NewSessionRouteDependencies
  const route = routeHarness<Page>((router) => routeNewSession(router, dependencies))
  const answer = await route.call(newSession.worktreeForm, { ticket: '.scratch/board/issues/12-karte.md' }, fakePage(1))
  expect(form).toHaveBeenCalledWith('/repo', { ticket: '.scratch/board/issues/12-karte.md', feature: undefined })
  expect(answer).toMatchObject({ dirty: true, names: { name: 'board-12' } })
})

it('sagt dem Dialog, ob es Befehle der Vorbereitung gibt (worktree-management/06)', async () => {
  const form = vi.fn(async () => ({ base: 'main', bases: ['main'], dirty: false, short: '7f3a' }))
  const expectsSetup = vi.fn(async () => true)
  const dependencies = {
    registry: { environmentOf: () => ({ path: '/repo' }) },
    worktrees: { form, expectsSetup, rootsOf: () => [], create: vi.fn() }
  } as unknown as NewSessionRouteDependencies
  const route = routeHarness<Page>((router) => routeNewSession(router, dependencies))
  expect(await route.call(newSession.worktreeForm, {}, fakePage(1))).toMatchObject({ prepares: true })
  expect(expectsSetup).toHaveBeenCalledWith('/repo')
  expectsSetup.mockResolvedValueOnce(false)
  expect(await route.call(newSession.worktreeForm, {}, fakePage(1))).not.toHaveProperty('prepares')
})

it.each(['belegt', 'Umgebung gewechselt', 'Erlaubnis widerrufen'])(
  'prüft die manuelle Belegung vor dem Terminalstart und gibt sie genau einmal frei (%s)',
  async (fall) => {
    let path = '/repo'
    let allowed = true
    const dispose = vi.fn()
    const done = vi.fn()
    const claimWriter = vi.fn(async () => {
      if (fall === 'belegt') return { reason: 'busy' }
      if (fall === 'Umgebung gewechselt') path = '/anderes'
      if (fall === 'Erlaubnis widerrufen') allowed = false
      return { value: { dispose } }
    })
    const dependencies = {
      registry: { environmentOf: () => ({ path }) },
      unattendedAccount: { of: () => 'claude' },
      checkout: { nativeSessions: { claimWriter } },
      cli: {},
      platform: { id: 'linux' },
      files: { kind: async () => 'folder' },
      terminalAllowed: () => allowed,
      terminals: { prepareSession: testPreparation(), beginStart: () => done }
    } as unknown as NewSessionRouteDependencies
    const route = routeHarness<Page>((router) => routeNewSession(router, dependencies))
    const page = { ...fakePage(1), isClosed: () => false } as Page
    const result = await route.call(
      newSession.start,
      {
        requestId: 1,
        request: { folder: '', name: '', prompt: '', remember: false }
      },
      page
    )
    expect(claimWriter).toHaveBeenCalledWith('/repo', '/repo', expect.objectContaining({ kind: 'terminal' }))
    expect(result).toMatchObject({ ok: false, failure: { kind: allowed ? 'busy' : 'invalid-input' } })
    expect(done).toHaveBeenCalledWith()
    expect(dispose).toHaveBeenCalledTimes(fall === 'belegt' ? 0 : 1)
  }
)

it('löst beim Schnellstart ohne Dialog den verfügbaren Anbieter auf und entfernt ein inkompatibles Claude-Modell', async () => {
  const startCommand = vi.fn(async (_input: Record<string, unknown>) => ({
    ok: true as const,
    value: { file: '/opt/homebrew/bin/agy', args: [], env: {}, startMarker: null }
  }))
  const dependencies = {
    registry: { environmentOf: () => ({ path: '/repo' }) },
    cli: {},
    platform: { id: 'darwin' },
    files: { kind: async () => 'folder' },
    sessionChoices: {
      load: () => ({ value: { folder: '', model: 'sonnet' } }),
      save: vi.fn()
    },
    settings: { get: () => 'claude' },
    providersStatus: {
      status: () => ({
        providers: [
          { id: 'claude', state: 'unavailable' },
          { id: 'gemini', state: 'ready' }
        ],
        anyReady: true
      })
    },
    directTerminalFor: (providerId?: string) =>
      providerId === 'gemini'
        ? {
            startCommand,
            resumeCommand: vi.fn()
          }
        : undefined,
    terminals: { prepareSession: testPreparation(), beginStart: () => Object.assign(vi.fn(), { hold: vi.fn() }) },
    worktrees: {
      rootsOf: () => [],
      locationFolderOf: () => undefined,
      agentWorktreeOf: vi.fn(),
      reserveShellFolder: async () => ({ dispose: vi.fn() }),
      reserveWorktreeShell: async () => ({ dispose: vi.fn() })
    }
  } as unknown as NewSessionRouteDependencies

  const route = routeHarness<Page>((router) => routeNewSession(router, dependencies))
  const page = { ...fakePage(1), isClosed: () => false, send: vi.fn() } as unknown as Page
  const result = await route.call(newSession.start, { requestId: 2 }, page)

  expect(result).toMatchObject({ ok: true })
  expect(startCommand).toHaveBeenCalledOnce()
  expect(startCommand.mock.calls[0]?.[0]).toMatchObject({ providerId: 'gemini' })
  expect(startCommand.mock.calls[0]?.[0]).not.toHaveProperty('model')
})

it('legt für das Arbeitspaket einen Worktree auf der Vorgabe des Projekts an', async () => {
  const create = vi.fn(async () => ({
    path: '/repo.worktrees/package-test',
    branch: 'minimap/package/test',
    base: 'main'
  }))
  const dependencies = {
    registry: { environmentOf: () => ({ path: '/repo' }) },
    worktrees: { form: async () => ({ base: 'main', short: 'abcd' }), create }
  } as unknown as NewSessionRouteDependencies
  const route = routeHarness<Page>((router) => routeNewSession(router, dependencies))
  expect(await route.call(newSession.packageWorktree, { title: 'Test' }, fakePage(1))).toEqual({
    ok: true,
    path: '/repo.worktrees/package-test',
    branch: 'minimap/package/test',
    base: 'main'
  })
  expect(create).toHaveBeenCalledWith('/repo', { kind: 'new', base: 'main', short: 'abcd', packageTitle: 'Test' })
})

it.each(['geschlossen', 'gewechselt'])(
  'legt keinen Worktree an, wenn sich das Fenster beim Laden verändert hat (%s)',
  async (change) => {
    const page = fakePage(1)
    let path = '/repo'
    const create = vi.fn()
    const form = async () => {
      if (change === 'geschlossen') page.close()
      else path = '/anderes'
      return { base: 'main', short: 'abcd' }
    }
    const dependencies = {
      registry: { environmentOf: () => ({ path }) },
      worktrees: { form, create }
    } as unknown as NewSessionRouteDependencies
    const route = routeHarness<Page>((router) => routeNewSession(router, dependencies))
    expect(await route.call(newSession.packageWorktree, { title: 'Test' }, page)).toEqual({ ok: false })
    expect(create).not.toHaveBeenCalled()
  }
)

describe('Konto eines Starts ohne Wahl (mehrere-konten/08)', () => {
  function setup(standard: string | undefined) {
    const save = vi.fn()
    const startInBackground = vi.fn(async (_input: { account?: string }) => ({
      ok: false as const,
      failure: { kind: 'not-started' as const, message: '' }
    }))
    const dependencies = {
      registry: { environmentOf: () => ({ path: '/repo' }) },
      platform: { id: 'linux' },
      files: { kind: async () => 'folder' },
      sessionChoices: { load: () => ({ value: { folder: '' } }), save },
      unattendedAccount: { of: () => standard },
      cli: { startInBackground },
      terminals: { prepareSession: testPreparation(), beginStart: () => Object.assign(vi.fn(), { hold: vi.fn() }) },
      log: { error: vi.fn() }
    } as unknown as NewSessionRouteDependencies
    const route = routeHarness<Page>((router) => routeNewSession(router, dependencies))
    const page = { ...fakePage(1), isClosed: () => false, send: vi.fn() } as unknown as Page
    const start = (input: object) => route.call(newSession.start, { requestId: 1, ...input }, page)
    return { start, save, accounts: () => startInBackground.mock.calls.map(([input]) => input.account) }
  }
  const request = { folder: '', name: '', prompt: '', remember: false }

  it('nimmt beim Schnellstart und ohne Angabe das Standardkonto des Ordners, sonst das gewählte', async () => {
    const { start, accounts } = setup('claude:arbeit')
    await start({})
    await start({ request })
    await start({ request: { ...request, account: 'claude' } })
    expect(accounts()).toEqual(['claude:arbeit', 'claude:arbeit', 'claude'])
  })

  it('merkt sich das im Dialog gewählte Konto nicht', async () => {
    const { start, save } = setup('claude:arbeit')
    await start({ request: { folder: '', name: '', prompt: '', account: 'claude:kunde' } })
    expect(save).toHaveBeenCalledOnce()
    expect(JSON.stringify(save.mock.calls)).not.toContain('kunde')
  })

  it('startet nichts, wenn es nicht lesbar ist', async () => {
    const { start, accounts } = setup(undefined)
    expect(await start({})).toMatchObject({ ok: false, failure: { kind: 'account-missing' } })
    expect(accounts()).toEqual([])
  })
})
