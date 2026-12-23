import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { startNewSession, type NewSessionDependencies } from '@src/main/sessions/new-session'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { sid } from '@tests/fakes/session-id'
import { dependencies, folder, noWorktrees, pageId, releaseNewSessionsOf } from './new-session-fakes'
import { fakePage } from '@tests/fakes/connection'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { byArgs } from '@tests/fakes/cli-calls'

describe('Was der Agent über seinen Worktree erfährt (worktree-management/07)', () => {
  const lookup = async (attachId: string) => (attachId === 'e122b841' ? sid('volle-id') : undefined)
  const started = async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 })
  const agentWorktreeOf = vi.fn(async () => ({
    name: '07-x',
    branch: 'minimap/wm/07-x',
    base: 'main',
    portBase: 41020
  }))
  const variables = {
    MINIMAP_WORKTREE: '07-x',
    MINIMAP_WORKTREE_BRANCH: 'minimap/wm/07-x',
    MINIMAP_WORKTREE_BASE: 'main',
    MINIMAP_PORT_BASE: '41020'
  }
  const prompt = 'Arbeite in {{worktree}} auf {{branch}} ab {{base}}. {{spec}}'

  function withWorktree(
    path: string,
    run: ClaudeProcess['runClaude'],
    create: NonNullable<NewSessionDependencies['worktrees']>['create'] = vi.fn()
  ): NewSessionDependencies {
    return {
      ...dependencies(run, lookup),
      worktrees: { ...noWorktrees(), rootsOf: () => [path], create, agentWorktreeOf }
    }
  }

  it('ein neuer Worktree: claude --bg im Terminal bekommt die Variablen', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const path = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
    const viaTerminal = vi.fn(started)
    try {
      const result = await startNewSession(
        withWorktree(path, vi.fn(), async () => ({ path, branch: 'minimap/wm/07-x', base: 'main' })),
        folder,
        { folder: '', name: 'Im Worktree' },
        owner,
        () => {},
        byArgs(viaTerminal),
        { kind: 'new', base: 'main', short: '7f3a' }
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(agentWorktreeOf).toHaveBeenCalledWith(import.meta.dirname, path)
      expect(viaTerminal).toHaveBeenCalledExactlyOnceWith(['--bg', '--name=Im Worktree'], path, undefined, variables)
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })

  it('die Vorbereitung eines neuen Worktrees bekommt dieselben Angaben samt Port-Block (worktree-management/06)', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const path = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
    const prepare = vi.fn(async () => ({ ok: true as const }))
    try {
      const base = withWorktree(path, vi.fn(), async () => ({ path, branch: 'minimap/wm/07-x', base: 'main' }))
      const result = await startNewSession(
        { ...base, worktrees: { ...base.worktrees!, prepare } },
        folder,
        { folder: '' },
        owner,
        () => {},
        vi.fn(started),
        { kind: 'new', base: 'main', short: '7f3a' }
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(prepare).toHaveBeenCalledExactlyOnceWith(
        folder,
        path,
        { name: '07-x', branch: 'minimap/wm/07-x', base: 'main', portBase: 41020 },
        expect.anything()
      )
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })

  it('claude --bg ohne Terminal bekommt die Variablen, die Platzhalter sind gefüllt', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const path = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
    const run = vi.fn<ClaudeProcess['runClaude']>(started)
    try {
      const result = await startNewSession(
        withWorktree(path, run),
        folder,
        { folder: '', prompt },
        owner,
        () => {},
        undefined,
        { kind: 'existing', path }
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(run).toHaveBeenCalledExactlyOnceWith(
        ['--bg', '--', 'Arbeite in 07-x auf minimap/wm/07-x ab main. {{spec}}'],
        { cwd: path, timing: 'bg', env: variables }
      )
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })

  it('auch der Weg über den Hinweis zu bypassPermissions bekommt die Variablen', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const path = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-')))
    const run = vi.fn<ClaudeProcess['runClaude']>(started)
    try {
      const result = await startNewSession(
        withWorktree(path, run),
        folder,
        { folder: '', profile: 'full' },
        owner,
        () => {},
        vi.fn(started),
        { kind: 'existing', path }
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(run).toHaveBeenCalledWith(expect.any(Array), { cwd: path, timing: 'bg', env: variables })
    } finally {
      releaseNewSessionsOf(owner)
      await rm(path, { recursive: true, force: true })
    }
  })

  it('ohne Worktree: keine Variablen, die Platzhalter werden leer', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const viaTerminal = vi.fn(started)
    try {
      const result = await startNewSession(
        dependencies(vi.fn(), lookup),
        folder,
        { folder: '', prompt: 'Los {{worktree}}\n{{branch}}' },
        owner,
        () => {},
        byArgs(viaTerminal)
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(viaTerminal).toHaveBeenCalledExactlyOnceWith(['--bg', '--', 'Los\n'], folder, undefined, undefined)
    } finally {
      releaseNewSessionsOf(owner)
    }
  })

  it('ohne Worktree mit Git-Port: Branch und Basis aus dem Repository im Startordner (cli-aufrufe/36)', async () => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const viaTerminal = vi.fn(started)
    const gitCli = fakeGitCli({
      currentBranch: gitOutput('feature/x\n'),
      listBranches: gitOutput('refs/heads/main\nrefs/heads/feature/x'),
      remoteBranches: gitOutput('')
    })
    try {
      const result = await startNewSession(
        { ...dependencies(vi.fn(), lookup), gitCli },
        folder,
        { folder: '', prompt: 'Auf {{branch}} ab {{base}}' },
        owner,
        () => {},
        byArgs(viaTerminal)
      )
      expect(result).toEqual({ ok: true, sessionId: 'volle-id' })
      expect(viaTerminal).toHaveBeenCalledExactlyOnceWith(
        ['--bg', '--', 'Auf feature/x ab main'],
        folder,
        undefined,
        undefined
      )
      expect(gitCli.calls.map(({ args }) => args[0])).toEqual([folder, folder, folder])
    } finally {
      releaseNewSessionsOf(owner)
    }
  })
})
