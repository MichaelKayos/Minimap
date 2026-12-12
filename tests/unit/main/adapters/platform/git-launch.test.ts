import { describe, expect, it, vi } from 'vitest'
import { posix } from 'node:path'
import {
  findInFolders,
  findPosixGit,
  gitEnvironment,
  gitRunner,
  spawnGit
} from '@src/main/adapters/platform/git-launch'

describe('findInFolders', () => {
  it('die erste vorhandene Datei', () => {
    const present = new Set(['/b/git', '/c/git'])
    expect(findInFolders(['/a', '/b', '/c'], 'git', (file) => present.has(file), posix.join)).toBe('/b/git')
    expect(findInFolders(['/a'], 'git', () => false, posix.join)).toBeUndefined()
  })
})

describe('gitEnvironment', () => {
  it('ohne Rückfrage und ohne optionale Sperren, der Rest bleibt', () => {
    expect(gitEnvironment({ PATH: '/bin' })).toEqual({
      PATH: '/bin',
      GIT_TERMINAL_PROMPT: '0',
      GIT_OPTIONAL_LOCKS: '0'
    })
  })
})

describe('spawnGit', () => {
  const env = { ...process.env }

  it('fehlende Datei ergibt „missing“', async () => {
    expect(await spawnGit('/gibt/es/nicht/git', ['--version'], { env, timeoutMs: 5_000 })).toEqual({
      reason: 'missing'
    })
  })

  it('Ausgabe und Exit-Code eines Programms', async () => {
    const run = await spawnGit(process.execPath, ['-e', 'process.stdout.write("ok"); process.exit(3)'], {
      env,
      timeoutMs: 5_000
    })
    expect(run).toEqual({ stdout: 'ok', stderr: '', exitCode: 3 })
  })

  it('Zeitlimit beendet den Prozess', async () => {
    const run = await spawnGit(process.execPath, ['-e', 'setTimeout(() => {}, 10_000)'], { env, timeoutMs: 100 })
    expect(run).toEqual({ reason: 'timeout' })
  })

  it('Abbrechen beendet den Prozess vor dem Zeitlimit (worktree-management/19)', async () => {
    const stop = new AbortController()
    const started = Date.now()
    const run = spawnGit(process.execPath, ['-e', 'setTimeout(() => {}, 10_000)'], {
      env,
      timeoutMs: 10_000,
      signal: stop.signal
    })
    setTimeout(() => stop.abort(), 50)
    expect(await run).toEqual({ reason: 'failed' })
    expect(Date.now() - started).toBeLessThan(5_000)
  })

  it('ein schon abgebrochener Aufruf startet nichts', async () => {
    const stop = new AbortController()
    stop.abort()
    expect(
      await spawnGit(process.execPath, ['-e', 'setTimeout(() => {}, 10_000)'], {
        env,
        timeoutMs: 10_000,
        signal: stop.signal
      })
    ).toEqual({ reason: 'failed' })
  })
})

describe('findPosixGit', () => {
  const present = (file: string) => file === '/opt/homebrew/bin/git'

  it('im PATH der Login-Shell, mit der Umgebung für git', async () => {
    const found = await findPosixGit({ PATH: 'relativ:/usr/bin:/opt/homebrew/bin' }, present)
    expect(found).toEqual({
      file: '/opt/homebrew/bin/git',
      env: { PATH: 'relativ:/usr/bin:/opt/homebrew/bin', GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' }
    })
  })

  it('nichts, wenn es fehlt oder nicht laufen darf', async () => {
    expect(await findPosixGit({}, present)).toBeUndefined()
    expect(await findPosixGit({ PATH: '/opt/homebrew/bin' }, present, async () => false)).toBeUndefined()
  })
})

describe('gitRunner', () => {
  const ok = { stdout: '', stderr: '', exitCode: 0 }

  it('sucht einmal und startet mit Ordner und Zeitlimit', async () => {
    const find = vi.fn(() => 'git')
    const run = vi.fn(async () => ok)
    const runGit = gitRunner(find, run)
    await runGit(['--version'], { timeoutMs: 100 })
    expect(await runGit(['status'], { cwd: '/repo', timeoutMs: 200 })).toEqual(ok)
    expect(find).toHaveBeenCalledOnce()
    expect(run).toHaveBeenLastCalledWith('git', ['status'], { cwd: '/repo', timeoutMs: 200 })
  })

  it('ohne git „missing“, nach „missing“ neu gesucht', async () => {
    expect(await gitRunner(() => undefined, vi.fn())(['--version'], { timeoutMs: 1 })).toEqual({ reason: 'missing' })
    const find = vi.fn(async () => 'git')
    const runGit = gitRunner(find, vi.fn().mockResolvedValueOnce({ reason: 'missing' }).mockResolvedValue(ok))
    await runGit(['--version'], { timeoutMs: 1 })
    await runGit(['--version'], { timeoutMs: 1 })
    expect(find).toHaveBeenCalledTimes(2)
  })
})
