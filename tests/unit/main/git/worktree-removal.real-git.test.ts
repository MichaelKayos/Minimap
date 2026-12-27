import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { cleanUpPreview } from '@src/main/git/worktree-cleanup'
import { createWorktreeMemory } from '@src/main/git/worktree-memory'
import { createWorktreeRemoval } from '@src/main/git/worktree-removal'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakeWorktreeFiles } from '@tests/fakes/worktree-files'
import { realGitRepo } from './real-git'

async function setup() {
  const { repo, cli, git } = await realGitRepo()
  const path = repo + '-wt'
  await git('config', 'status.showUntrackedFiles', 'no')
  await writeFile(join(repo, 'alt.txt'), 'alt')
  await writeFile(join(repo, '.gitignore'), '.env\n')
  await git('add', '.')
  await git('-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '-m', 'Anfang')
  await git('worktree', 'add', '-b', 'test', path)
  const log = { error: vi.fn() }
  const platform = repo.startsWith('/') ? 'posix' : 'win32'
  const memory = createWorktreeMemory(jsonWorktrees(fakeAppData()), log, platform)
  const sources = {
    cli,
    files: fakeWorktreeFiles('all'),
    platform,
    log,
    reserveCleanup: () => ({ dispose: vi.fn() })
  } as const
  const activity = {
    sessions: { environmentSessions: async () => [] },
    terminals: { isStartingIn: () => false, isResuming: () => false, shellFolders: () => [] },
    end: vi.fn(async () => 'ended' as const)
  }
  const removal = createWorktreeRemoval(sources, memory, vi.fn())
  const file = join(path, 'neu', 'Entwurf 1.txt')
  async function draft() {
    await mkdir(join(path, 'neu'))
    await writeFile(file, 'bleibt')
  }
  return { repo, path, cli, file, draft, memory, removal, activity, sources }
}

describe('Echtes Git mit status.showUntrackedFiles=no (worktree-management/26)', () => {
  it.each(['cleanUp', 'removeWorktree'] as const)(
    '%s lässt die nicht verfolgte Datei stehen',
    async (action) => {
      const { repo, path, cli, file, draft, memory, removal, activity, sources } = await setup()
      if (action === 'cleanUp') memory.rememberCommits(repo, path, 'test')
      await draft()
      await writeFile(join(path, '.env'), 'ignoriert')
      expect(await cli.status(path)).toMatchObject({ exitCode: 0, stdout: expect.not.stringContaining('? ') })
      const preview = await cleanUpPreview(repo, path, sources)
      expect(await removal[action](repo, path, activity)).toEqual({ ok: false, reason: 'changed' })
      expect(await readFile(file, 'utf8')).toBe('bleibt')
      expect(preview).toMatchObject({ ignored: ['.env'], untracked: ['neu/Entwurf 1.txt'] })
    },
    30000
  )

  it('Git selbst verweigert auch eine erst nach der Prüfung angelegte Datei', async () => {
    const { repo, path, cli, file, draft } = await setup()
    await draft()
    const run = await cli.removeWorktree(repo, path)
    expect('exitCode' in run && run.exitCode !== 0).toBe(true)
    expect(await readFile(file, 'utf8')).toBe('bleibt')
  }, 30000)

  it('eine beim Entsperren hinzugekommene Datei bleibt stehen, die Sperre kommt zurück', async () => {
    const { repo, path, cli, file, draft, memory, removal, activity } = await setup()
    memory.remember(repo, path, { owner: { kind: 'none' }, base: 'main' })
    expect(await cli.lockWorktree(repo, path)).toMatchObject({ exitCode: 0 })
    vi.spyOn(cli, 'removeWorktree').mockResolvedValueOnce({ reason: 'timeout' })
    expect(await removal.removeWorktree(repo, path, activity)).toEqual({ ok: false, reason: 'timeout' })
    await unlink(join(path, 'alt.txt'))
    const unlock = cli.unlockWorktree
    vi.spyOn(cli, 'unlockWorktree').mockImplementationOnce(async (...args) => {
      const result = await unlock(...args)
      await draft()
      return result
    })
    expect(await removal.removeWorktree(repo, path, activity)).toEqual({ ok: false, reason: 'changed' })
    expect(await readFile(file, 'utf8')).toBe('bleibt')
    expect(await cli.listWorktrees(repo)).toMatchObject({ stdout: expect.stringContaining('locked') })
  }, 30000)

  it('nach Zeitlimit verhindern neue Dateien neben gelöschten jedes Erzwingen', async () => {
    const { repo, path, cli, file, draft, removal, activity } = await setup()
    vi.spyOn(cli, 'removeWorktree').mockResolvedValueOnce({ reason: 'timeout' })
    const force = vi.spyOn(cli, 'forceRemoveWorktree')
    expect(await removal.removeWorktree(repo, path, activity)).toEqual({ ok: false, reason: 'timeout' })
    await unlink(join(path, 'alt.txt'))
    await draft()
    expect(await removal.removeWorktree(repo, path, activity)).toEqual({ ok: false, reason: 'changed' })
    expect(force).not.toHaveBeenCalled()
    expect(await readFile(file, 'utf8')).toBe('bleibt')
  }, 30000)
})
