import { remoteClaims } from '@src/main/git/remote-claims'
import { createGitHubClient } from '@src/main/adapters/github-cli'
import { writeFile } from 'node:fs/promises'
import { expect, it } from 'vitest'
import { synchronize } from '@src/main/git/autopilot-sync'
import { realGitRepo } from '../git/real-git'

it('ergänzt nur mit Anmeldung den passenden PR aus dem verknüpften Repo', async () => {
  const url = 'https://github.com/Test/repo.git'
  const branch = 'minimap/f/01-test'
  const pr = { number: 7, head: { ref: branch, sha: 'a', repo: { full_name: 'Test/repo' } }, base: { ref: 'main' } }
  expect(await createGitHubClient(async () => false).remotePulls(url, 'main')).toEqual(new Map())
  expect(
    (await createGitHubClient(async (args) => args[0] === 'auth' || [pr]).remotePulls(url, 'main')).get(branch)
  ).toBe('https://github.com/Test/repo/pull/7')
})

it('erkennt im zweiten Klon den Anspruch bis zum Squash-Merge', async () => {
  const { git, cli, repo } = await realGitRepo()
  const commit = ['-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '--allow-empty', '-m', 'Test']
  await git(...commit)
  await git('clone', '-b', 'main', '.', '../peer')
  await git('remote', 'add', 'team', '../peer')
  await git('fetch', 'team')
  await git('branch', '--set-upstream-to=team/main')
  const branch = 'minimap/f/01-test'
  await git('-C', '../peer', 'switch', '-c', branch)
  await writeFile(repo + '/../peer/work', 'Text')
  await git('-C', '../peer', 'add', 'work')
  await git('-C', '../peer', ...commit)
  expect((await synchronize(cli, repo, remoteClaims)).claims).toMatchObject([{ branch, feature: 'f', number: '01' }])
  await git('merge', '--squash', 'team/' + branch)
  await git(...commit, '-m', 'Squash')
  expect((await synchronize(cli, repo, remoteClaims)).claims).toEqual([])
}, 60000)
