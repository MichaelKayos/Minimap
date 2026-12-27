import { remoteClaims } from '@src/main/git/remote-claims'
import { writeFile, rm } from 'node:fs/promises'
import { expect, it } from 'vitest'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { synchronize } from '@src/main/git/autopilot-sync'
import { realGitRepo } from '../git/real-git'

it('lässt lokale Branches in Ruhe und meldet das unerreichbare Remote des Upstreams', async () => {
  const git = fakeGitCli({ upstream: gitOutput('*\0refs/heads/main\0\0') })
  expect(await synchronize(git, '/repo', remoteClaims)).toEqual({})
  expect(git.calls).toHaveLength(1)
  const offline = fakeGitCli({
    upstream: gitOutput('*\0refs/heads/main\0team\0refs/heads/main'),
    fetch: { reason: 'timeout' }
  })
  expect(await synchronize(offline, '/repo', remoteClaims)).toEqual({ problem: 'offline' })
  expect(offline.calls.at(-1)).toEqual({ command: 'fetch', args: ['/repo', 'team'] })
})

it('holt vom verknüpften Remote und spult nur einen sauberen, nicht auseinander gelaufenen Branch vor', async () => {
  const { git, cli, repo } = await realGitRepo()
  const commit = ['-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '--allow-empty', '-m', 'Test']
  await git(...commit)
  expect(await synchronize(cli, repo, remoteClaims)).toEqual({})
  await git('clone', '-b', 'main', '.', '../peer')
  await git('remote', 'add', 'team', '../peer')
  await git('fetch', 'team')
  await git('branch', '--set-upstream-to=team/main')
  const head = () => git('rev-parse', 'HEAD')
  const before = await head()
  await git('-C', '../peer', ...commit)
  await writeFile(repo + '/ungespeichert', 'Text')
  expect(await synchronize(cli, repo, remoteClaims)).toMatchObject({ remote: 'team', problem: 'dirty' })
  expect(await head()).toEqual(before)
  await rm(repo + '/ungespeichert')
  expect(await synchronize(cli, repo, remoteClaims)).toMatchObject({ advanced: true, remote: 'team' })
  expect(await head()).not.toBe(before)
  await git('-C', '../peer', ...commit)
  await git(...commit, '-m', 'lokal')
  const local = await head()
  expect((await synchronize(cli, repo, remoteClaims)).problem).toBe('diverged')
  expect(await head()).toBe(local)
}, 60000)
