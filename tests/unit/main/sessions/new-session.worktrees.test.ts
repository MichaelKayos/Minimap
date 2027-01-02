import { absolutePath } from '@src/shared/brands'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { startNewSession, type NewSessionDependencies } from '@src/main/sessions/new-session'
import { sid } from '@tests/fakes/session-id'
import {
  dependencies,
  folder,
  mayAttach,
  noWorktrees,
  pageId,
  releaseNewSessionsOf,
  terminals
} from './new-session-fakes'
import { fakePage } from '@tests/fakes/connection'
import { byArgs } from '@tests/fakes/cli-calls'

describe('Start im Worktree (worktree-management/04)', () => {
  const runClaude = vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 1 }))
  const lookup = async (attachId: string) => (attachId === 'e122b841' ? sid('volle-id') : undefined)
  const started = async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 })

  /** Ein Ordner für den Worktree, wie Git ihn angelegt hätte. */
  async function worktreeFolder(): Promise<string> {
    return realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
  }

  function withWorktrees(
    create: NonNullable<NewSessionDependencies['worktrees']>['create'],
    roots: string[] = []
  ): NewSessionDependencies {
    return { ...dependencies(runClaude, lookup), worktrees: { ...noWorktrees(), rootsOf: () => roots, create } }
  }

  it('legt den Worktree an und startet claude --bg mit ihm als Startordner', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const path = await worktreeFolder()
    const create = vi.fn(async () => ({ path, branch: 'minimap/session-7f3a', base: 'main' }))
    const phases: string[] = []
    const viaTerminal = vi.fn(started)
    try {
      const request = { kind: 'new' as const, base: 'main', short: '7f3a' }
      const result = await startNewSession(
        withWorktrees(create),
        folder,
        { folder: '', name: 'Im Worktree' },
        owner,
        (phase) => phases.push(phase),
        byArgs(viaTerminal),
        request
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(create).toHaveBeenCalledWith(import.meta.dirname, request)
      expect(viaTerminal).toHaveBeenCalledExactlyOnceWith(['--bg', '--name=Im Worktree'], path, undefined, {
        MINIMAP_WORKTREE: basename(path),
        MINIMAP_WORKTREE_BRANCH: '',
        MINIMAP_WORKTREE_BASE: ''
      })
      expect(phases).toEqual(['worktree', 'launching', 'discovering'])
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })

  it('scheitert der Start danach, nennt das Ergebnis den Worktree, der bleibt', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const path = await worktreeFolder()
    try {
      const result = await startNewSession(
        withWorktrees(async () => ({ path, branch: 'minimap/session-7f3a', base: 'main' })),
        folder,
        { folder: '' },
        owner,
        () => {},
        async () => ({ stdout: '❯ No, exit', stderr: '', exitCode: 1 }),
        { kind: 'new', base: 'main', short: '7f3a' }
      )
      expect(result).toMatchObject({ ok: false, failure: { kind: 'ended-in-terminal' }, worktree: path })
    } finally {
      await rm(path, { recursive: true, force: true })
    }
  })

  it('entsteht der Worktree nicht, startet nichts, und der Grund steht als Wort da', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const viaTerminal = vi.fn(started)
    const result = await startNewSession(
      withWorktrees(async () => ({ reason: 'exit' as const })),
      folder,
      { folder: '' },
      owner,
      () => {},
      byArgs(viaTerminal),
      { kind: 'new', base: 'nope', short: '7f3a' }
    )
    expect(result).toEqual({
      ok: false,
      failure: {
        kind: 'cli-failed',
        // Die Meldung von Git steht ganz im Protokoll; hier ohne Zeile von Git.
        message: 'Der Worktree wurde nicht angelegt: Git lehnte ab.'
      }
    })
    expect(viaTerminal).not.toHaveBeenCalled()
  })

  it("Git's erste Zeile kommt mit dem Grund (worktree-management/17)", async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const result = await startNewSession(
      withWorktrees(async () => ({ reason: 'exit' as const, gitMessage: 'fatal: invalid reference: nope' })),
      folder,
      { folder: '' },
      owner,
      () => {},
      vi.fn(started),
      { kind: 'new', base: 'nope', short: '7f3a' }
    )
    expect(result).toMatchObject({
      ok: false,
      failure: { kind: 'cli-failed' },
      gitMessage: 'fatal: invalid reference: nope'
    })
  })

  it('halb angelegt: kein Start, kein Versuch darin, das Ergebnis nennt den halben Worktree (worktree-management/17)', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const viaTerminal = vi.fn(started)
    const result = await startNewSession(
      withWorktrees(async () => ({ reason: 'incomplete' as const, worktree: '/repo.worktrees/session-7f3a' })),
      folder,
      { folder: '' },
      owner,
      () => {},
      byArgs(viaTerminal),
      { kind: 'new', base: 'main', short: '7f3a' }
    )
    expect(result).toEqual({
      ok: false,
      failure: { kind: 'worktree-incomplete', message: 'Git hat den Worktree nicht fertig angelegt.' },
      incomplete: '/repo.worktrees/session-7f3a'
    })
    expect(viaTerminal).not.toHaveBeenCalled()
  })

  it('ein vorhandener Worktree der Umgebung ist der Startordner', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const path = await worktreeFolder()
    const create = vi.fn()
    const viaTerminal = vi.fn(started)
    const dependencies = withWorktrees(create, [path])
    try {
      const result = await startNewSession(dependencies, folder, { folder: '' }, owner, () => {}, byArgs(viaTerminal), {
        kind: 'existing',
        path
      })
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(viaTerminal).toHaveBeenCalledWith(
        ['--bg'],
        path,
        undefined,
        expect.objectContaining({ MINIMAP_WORKTREE: basename(path) })
      )
      expect(create).not.toHaveBeenCalled()
      // Ab jetzt nie mehr der halbe Worktree aus diesem Lauf (Q42): `--force` nähme die Arbeit der Session mit.
      expect(dependencies.worktrees.noteUsed).toHaveBeenCalledWith(folder, path)
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })

  it('während des Entfernens startet keine Session in einem vorhandenen Worktree', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const path = tmpdir()
    const viaTerminal = vi.fn(started)
    const deps = withWorktrees(vi.fn(), [path])
    deps.worktrees.reserveWorktreeShell = async () => undefined
    const result = await startNewSession(deps, folder, { folder: '' }, owner, () => {}, byArgs(viaTerminal), {
      kind: 'existing',
      path
    })
    expect(result).toMatchObject({ ok: false, failure: { kind: 'busy' } })
    expect(viaTerminal).not.toHaveBeenCalled()
    expect(deps.worktrees.noteUsed).not.toHaveBeenCalled()
  })

  it('einen Ordner, der kein Worktree der Umgebung ist, nimmt es nicht', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const viaTerminal = vi.fn(started)
    const result = await startNewSession(
      withWorktrees(vi.fn(), ['/repo.worktrees/a']),
      folder,
      { folder: '' },
      owner,
      () => {},
      byArgs(viaTerminal),
      { kind: 'existing', path: tmpdir() }
    )
    expect(result).toMatchObject({ ok: false, failure: { kind: 'gone' } })
    expect(viaTerminal).not.toHaveBeenCalled()
  })
  describe('Vorbereitung des neuen Worktrees (worktree-management/06)', () => {
    const facts = (path: string) => ({ path, branch: 'minimap/session-7f3a', base: 'main' })

    it('kopiert und bereitet vor, mit Ausgabe, bevor claude startet; ein vorhandener Worktree nicht', async () => {
      const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
      const path = await worktreeFolder()
      const prepare = vi.fn(
        async (
          _env: string,
          _path: string,
          _wt: unknown,
          report: { phase(step: 'copying' | 'setup'): void; output(text: string): void }
        ) => {
          report.phase('copying')
          report.phase('setup')
          report.output('> npm ci\n')
          return { ok: true as const }
        }
      )
      const phases: string[] = []
      const output: string[] = []
      try {
        const dependencies = {
          ...withWorktrees(async () => facts(path)),
          worktrees: { ...noWorktrees(), rootsOf: () => [path], create: async () => facts(path), prepare }
        }
        const result = await startNewSession(
          dependencies,
          folder,
          { folder: '' },
          owner,
          (phase) => phases.push(phase),
          vi.fn(started),
          { kind: 'new', base: 'main', short: '7f3a' },
          (text) => output.push(text)
        )
        expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
        // Was der Agent erfährt, hier nur der Name; ein neuer Worktree ohne Zustimmung vorher.
        expect(prepare).toHaveBeenCalledWith(
          folder,
          path,
          { name: basename(path), branch: '', base: '' },
          expect.objectContaining({ approved: undefined })
        )
        expect(phases).toEqual(['worktree', 'copying', 'setup', 'launching', 'discovering'])
        expect(output).toEqual(['> npm ci\n'])
        releaseNewSessionsOf(owner)
        prepare.mockClear()
        await startNewSession(dependencies, folder, { folder: '' }, owner, () => {}, vi.fn(started), {
          kind: 'existing',
          path
        })
        expect(prepare).not.toHaveBeenCalled()
      } finally {
        releaseNewSessionsOf(owner)
        await rm(path, { recursive: true, force: true })
      }
    })

    it.each([
      [{ ok: false, step: 'setup', command: 'npm ci', exitCode: 1 }, '„npm ci“ endete mit Code 1.'],
      [{ ok: false, step: 'setup', command: 'npm ci', reason: 'timeout' }, '„npm ci“: Zeitlimit überschritten.'],
      [{ ok: false, step: 'copy', files: ['.env', 'certs/a.pem'] }, 'Nicht kopiert: .env, certs/a.pem.'],
      [
        { ok: false, step: 'copy', ignored: true },
        'Git nannte die ignorierten Dateien nicht. Aus .worktreeinclude wurde nichts kopiert.'
      ]
    ] as const)('scheitert sie (%o), startet nichts, und der Worktree bleibt', async (prepared, message) => {
      const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
      const viaTerminal = vi.fn(started)
      const result = await startNewSession(
        {
          ...withWorktrees(async () => facts('/repo.worktrees/session-7f3a')),
          worktrees: {
            ...noWorktrees(),
            create: async () => facts('/repo.worktrees/session-7f3a'),
            prepare: async () => ({ ...prepared }) as never
          }
        },
        folder,
        { folder: '' },
        owner,
        () => {},
        byArgs(viaTerminal),
        { kind: 'new', base: 'main', short: '7f3a' }
      )
      expect(result).toEqual({
        ok: false,
        failure: { kind: 'preparation-failed', message },
        worktree: '/repo.worktrees/session-7f3a'
      })
      expect(viaTerminal).not.toHaveBeenCalled()
    })
  })
})

describe('Vorbereitung nur nach Zustimmung (Spec Q34)', () => {
  const lookup = async (attachId: string) => (attachId === 'e122b841' ? sid('volle-id') : undefined)
  const started = async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 })
  const commands = ['npm ci', 'npm run gen']

  it('fragt der neue Worktree nach seinen Befehlen, endet der Start mit ihnen, und das Anhängen wartet nicht mehr', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const viaTerminal = vi.fn(started)
    const path = '/repo.worktrees/session-7f3a'
    const result = await startNewSession(
      {
        ...dependencies(vi.fn(), lookup),
        worktrees: {
          ...noWorktrees(),
          create: async () => ({ path, branch: 'minimap/session-7f3a', base: 'main' }),
          prepare: async () => ({ ok: false, step: 'setup', approval: commands })
        }
      },
      folder,
      { folder: '' },
      owner,
      () => {},
      byArgs(viaTerminal),
      { kind: 'new', base: 'main', short: '7f3a' }
    )
    expect(result).toEqual({
      ok: false,
      failure: { kind: 'setup-approval', message: 'npm ci\nnpm run gen' },
      worktree: path,
      setup: commands
    })
    expect(viaTerminal).not.toHaveBeenCalled()
    // Kein offener Start hält ein anderes Fenster auf, während der Nutzer überlegt.
    const other = { ...fakePage(pageId()), isClosed: () => false } as Page
    expect(await mayAttach(sid('andere-session'), other, folder)).toEqual({ attachId: undefined })
  })

  it('„Ausführen“: der vorhandene Worktree wird mit genau den zugelassenen Befehlen vorbereitet, dann startet claude', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const path = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
    const prepare = vi.fn<NewSessionDependencies['worktrees']['prepare']>(async () => ({ ok: true }))
    const viaTerminal = vi.fn(started)
    try {
      const result = await startNewSession(
        { ...dependencies(vi.fn(), lookup), worktrees: { ...noWorktrees(), rootsOf: () => [path], prepare } },
        folder,
        { folder: '' },
        owner,
        () => {},
        byArgs(viaTerminal),
        { kind: 'existing', path, setup: commands }
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(prepare).toHaveBeenCalledExactlyOnceWith(
        folder,
        path,
        expect.anything(),
        expect.objectContaining({ approved: commands })
      )
      expect(viaTerminal).toHaveBeenCalledOnce()
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })
})

describe('Ein neuer Worktree hält sich während seines eigenen Starts (worktree-management/18)', () => {
  it('sobald Git ihn angelegt hat, zählt er als „startet“, bis der Start endet', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const path = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
    const base = dependencies(
      vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 1 })),
      async () => sid('volle-id')
    )
    const during: boolean[] = []
    const prepare = vi.fn(async () => {
      during.push(terminals.isStartingIn(path))
      return { ok: true as const }
    })
    try {
      await startNewSession(
        {
          ...base,
          worktrees: {
            ...noWorktrees(),
            locationFolderOf: () => '/anderswo',
            create: async () => ({ path, branch: 'minimap/session-7f3a', base: 'main' }),
            prepare
          }
        },
        folder,
        { folder: '' },
        owner,
        () => {},
        vi.fn(async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 })),
        { kind: 'new', base: 'main', short: '7f3a' }
      )
      expect(during).toEqual([true])
      expect(terminals.isStartingIn(path)).toBe(false)
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })
})

describe('Ort eines neuen Worktrees beim Start (worktree-management/05)', () => {
  it('meldet vor dem ersten await den eingestellten Ort, nicht den ab Werk', async () => {
    const beginStart = vi.fn(() => Object.assign(() => {}, { hold: () => {} }))
    await startNewSession(
      {
        ...dependencies(vi.fn()),
        terminals: { beginStart, prepareSession: terminals.prepareSession },
        worktrees: { ...noWorktrees(), locationFolderOf: () => '/ssd/worktrees' }
      },
      absolutePath('/repo'),
      { folder: '' },
      { ...fakePage(pageId()), isClosed: () => false } as Page,
      () => {},
      undefined,
      { kind: 'new', base: 'main', short: '7f3a' }
    )
    expect(beginStart).toHaveBeenCalledWith(expect.anything(), '/repo', expect.any(String), ['/ssd/worktrees'])
  })
})
