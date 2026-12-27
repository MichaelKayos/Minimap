import { describe, expect, it, vi } from 'vitest'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { startNewSession, type NewSessionDependencies } from '@src/main/sessions/new-session'
import type { PrepareResult } from '@src/shared/git/worktree-preparation'
import { dependencies, folder, noWorktrees, pageId, releaseNewSessionsOf } from './new-session-fakes'
import { fakePage } from '@tests/fakes/connection'
import { byArgs } from '@tests/fakes/cli-calls'

/**
 * Anlegen, Kopieren und Vorbereiten abbrechen (worktree-management/19, Q40):
 * Der Start endet ohne Session; abgebrochenes Anlegen nennt keinen Worktree,
 * abgebrochenes Kopieren oder Vorbereiten den Worktree, der nicht vorbereitet bleibt.
 */
describe('Start abbrechen (worktree-management/19)', () => {
  const PATH = '/repo.worktrees/session-7f3a'
  const facts = { path: PATH, branch: 'minimap/session-7f3a', base: 'main' }
  const request = { kind: 'new', base: 'main', short: '7f3a' } as const

  async function startWith(worktrees: Partial<NewSessionDependencies['worktrees']>, stop = new AbortController()) {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const viaTerminal = vi.fn(async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 }))
    const all = { ...noWorktrees(), create: async () => facts, ...worktrees }
    try {
      const result = await startNewSession(
        { ...dependencies(vi.fn()), worktrees: all },
        folder,
        { folder: '' },
        owner,
        () => {},
        byArgs(viaTerminal),
        request,
        () => {},
        stop.signal
      )
      return { result, viaTerminal, worktrees: all, stop }
    } finally {
      releaseNewSessionsOf(owner)
    }
  }

  it('gibt das Signal an Anlegen und Vorbereiten weiter', async () => {
    const stop = new AbortController()
    const create = vi.fn(async () => facts)
    const prepare = vi.fn<NewSessionDependencies['worktrees']['prepare']>(async () => ({ ok: true }))
    await startWith({ create, prepare }, stop)
    expect(create).toHaveBeenCalledWith(folder, request, stop.signal)
    expect(prepare).toHaveBeenCalledWith(
      folder,
      PATH,
      expect.anything(),
      expect.objectContaining({ signal: stop.signal })
    )
  })

  it('abgebrochenes Anlegen: `worktree-cancelled`, kein Worktree im Ergebnis, kein claude', async () => {
    const { result, viaTerminal, worktrees } = await startWith({ create: async () => ({ reason: 'cancelled' }) })
    expect(result).toEqual({
      ok: false,
      failure: { kind: 'worktree-cancelled', message: 'Anlegen des Worktrees abgebrochen. Der Worktree ist entfernt.' }
    })
    expect(viaTerminal).not.toHaveBeenCalled()
    expect(worktrees.prepare).not.toHaveBeenCalled()
  })

  it.each([
    ['beim Kopieren', { ok: false, step: 'copy', cancelled: true }],
    ['an einem Befehl', { ok: false, step: 'setup', command: 'npm ci', reason: 'cancelled' }]
  ] satisfies [string, PrepareResult][])(
    'abgebrochene Vorbereitung %s: `preparation-cancelled`, der Worktree bleibt, nicht vorbereitet',
    async (_name, prepared) => {
      const { result, viaTerminal, worktrees } = await startWith({ prepare: async () => prepared })
      expect(result).toEqual({
        ok: false,
        failure: {
          kind: 'preparation-cancelled',
          message: 'Vorbereitung abgebrochen. Der Worktree bleibt, nicht vorbereitet.'
        },
        worktree: PATH
      })
      expect(viaTerminal).not.toHaveBeenCalled()
      expect(worktrees.markPrepared).toHaveBeenCalledWith(folder, PATH, false)
    }
  )

  it('endet `worktree add`, bevor der Abbruch greift, bleibt der Worktree, nicht vorbereitet, und nichts läuft mehr', async () => {
    const stop = new AbortController()
    const { result, viaTerminal, worktrees } = await startWith({ create: async () => (stop.abort(), facts) }, stop)
    expect(result).toMatchObject({ ok: false, failure: { kind: 'preparation-cancelled' }, worktree: PATH })
    expect(worktrees.prepare).not.toHaveBeenCalled()
    expect(worktrees.markPrepared).toHaveBeenCalledWith(folder, PATH, false)
    expect(viaTerminal).not.toHaveBeenCalled()
  })

  it('kommt der Abbruch nach der Vorbereitung, startet claude nicht mehr', async () => {
    const stop = new AbortController()
    const { result, viaTerminal } = await startWith({ prepare: async () => (stop.abort(), { ok: true }) }, stop)
    expect(result).toMatchObject({ ok: false, failure: { kind: 'preparation-cancelled' }, worktree: PATH })
    expect(viaTerminal).not.toHaveBeenCalled()
  })
})

describe('Ob die Vorbereitung bis zum Ende lief, für „nicht vorbereitet“ (Ticket 20)', () => {
  const PATH = '/repo.worktrees/session-7f3a'
  const facts = { path: PATH, branch: 'minimap/session-7f3a', base: 'main' }

  it.each([
    [{ ok: true }, true],
    [{ ok: false, step: 'setup', command: 'npm ci', exitCode: 1 }, false],
    [{ ok: false, step: 'setup', approval: ['npm ci'] }, false]
  ] satisfies [PrepareResult, boolean][])('nach %o: %s', async (prepared, expected) => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const worktrees = { ...noWorktrees(), create: async () => facts, prepare: async () => prepared }
    try {
      await startNewSession(
        { ...dependencies(vi.fn()), worktrees },
        folder,
        { folder: '' },
        owner,
        () => {},
        vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 1 })),
        { kind: 'new', base: 'main', short: '7f3a' }
      )
      expect(worktrees.markPrepared).toHaveBeenCalledExactlyOnceWith(folder, PATH, expected)
    } finally {
      releaseNewSessionsOf(owner)
    }
  })

  it('die Frage nach den Befehlen nennt, woher sie kommen (worktree-management/19)', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const origins = [{ file: 'package-lock.json', command: 'npm ci' }]
    try {
      const result = await startNewSession(
        {
          ...dependencies(vi.fn()),
          worktrees: {
            ...noWorktrees(),
            create: async () => facts,
            prepare: async () => ({ ok: false, step: 'setup', approval: ['npm ci'], origins })
          }
        },
        folder,
        { folder: '' },
        owner,
        () => {},
        undefined,
        { kind: 'new', base: 'main', short: '7f3a' }
      )
      expect(result).toMatchObject({ ok: false, setup: ['npm ci'], setupOrigins: origins })
    } finally {
      releaseNewSessionsOf(owner)
    }
  })
})
