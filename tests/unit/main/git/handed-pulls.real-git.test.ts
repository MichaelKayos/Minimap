/** Der Branch eines übergebenen Pull Requests im eigenen Worktree, mit echtem Git (remote-control/24); ins Netz geht nichts. */
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { handedPullsOf } from '@src/main/adapters/git-cli/handed-pulls'
import { repositoryOf } from '@src/main/adapters/github-cli/pr-remote'
import { spawnGit } from '@src/main/adapters/platform/git-launch'
import { absolutePath } from '@src/shared/brands'
import { realGitRepo } from './real-git'

const url = 'https://github.com/example/buchungen.git'

async function setup() {
  const { repo, git, env } = await realGitRepo()
  const hub = `${repo}/../hub.git`
  const tree = absolutePath(`${repo}/../baum`)
  const inTree = async (...args: string[]) => git('-C', tree, ...args)
  await git('config', 'user.name', 'Test')
  await git('config', 'user.email', 'test@example.org')
  await git('config', `url.${hub}.insteadOf`, url)
  await writeFile(join(repo, 'a.txt'), 'Anfang')
  await git('add', '.')
  await git('commit', '-qm', 'Anfang')
  await git('init', '-q', '--bare', hub)
  await git('remote', 'add', 'origin', url)
  // Der Branch des Pull Requests ist hier schon ausgecheckt, wie im Worktree der Idee.
  await git('checkout', '-qb', 'minimap/csv')
  await git('push', '-q', 'origin', 'minimap/csv')
  const pulls = handedPullsOf(
    { runGit: (args, options) => spawnGit('git', args, { ...options, env }) },
    { handed: {} as never, repositoryOf }
  )!
  const base = await pulls.fetch(absolutePath(repo), 'minimap/csv')
  await git('worktree', 'add', '-q', '-b', 'minimap/autopilot', tree, base!)
  const commit = async (text: string, cwd: string = tree) => {
    await writeFile(join(cwd, 'a.txt'), text)
    await git('-C', cwd, 'commit', '-qam', text)
  }
  const push = () => inTree('push', '-q', 'origin', 'HEAD:refs/heads/minimap/csv')
  return { repo, git, tree, inTree, pulls, commit, push }
}

it('arbeitet neben dem ausgecheckten Branch, und die Commits landen im Branch des Pull Requests', async () => {
  const { pulls, tree, commit, push, git, inTree } = await setup()
  expect(await pulls.pushed(tree, 'minimap/csv')).toBe(true)
  await commit('Gebaut')
  expect(await pulls.pushed(tree, 'minimap/csv')).toBe(false)
  await push()
  expect(await pulls.pushed(tree, 'minimap/csv')).toBe(true)
  const remote = (await git('ls-remote', 'origin', 'refs/heads/minimap/csv')).split('\t')[0]
  expect(remote).toBe((await inTree('rev-parse', 'HEAD')).trim())
  await writeFile(join(tree, 'a.txt'), 'nicht committet')
  expect(await pulls.pushed(tree, 'minimap/csv')).toBe(false)
})

it('holt die Antwort eines anderen Rechners nur vorwärts und überschreibt nichts', async () => {
  const { pulls, tree, repo, git, commit, inTree } = await setup()
  await commit('Antwort', repo)
  await git('push', '-q', 'origin', 'minimap/csv')
  await writeFile(join(tree, 'a.txt'), 'offen')
  expect(await pulls.advance(tree, 'minimap/csv')).toBe(false)
  await inTree('checkout', '-q', 'a.txt')
  expect(await pulls.advance(tree, 'minimap/csv')).toBe(true)
  expect((await inTree('log', '-1', '--format=%s')).trim()).toBe('Antwort')
  await commit('Eigenes')
  await commit('Fremdes', repo)
  await git('push', '-q', 'origin', 'minimap/csv')
  expect(await pulls.advance(tree, 'minimap/csv')).toBe(false)
  // Ohne Antwort ist nichts gesagt: Es kann später gehen.
  await inTree('config', '--unset-all', `url.${repo}/../hub.git.insteadOf`)
  await inTree('config', `url./gibt/es/nicht.insteadOf`, url)
  expect(await pulls.advance(tree, 'minimap/csv')).toBeUndefined()
})

it('kennt einen Branch nicht, der fehlt oder kein Name ist', async () => {
  const { pulls, repo } = await setup()
  for (const name of ['fehlt', '--upload-pack=x', 'a..b'])
    expect(await pulls.fetch(absolutePath(repo), name)).toBeUndefined()
})

it('beginnt beim Branch, den es hier schon gibt, holt ihn vorwärts nach und verliert keinen Commit', async () => {
  const { pulls, repo, git, commit, inTree, push } = await setup()
  const root = absolutePath(repo)
  const start = () => pulls.start(root, 'minimap/csv')
  const headOf = async (ref: string) => (await git('rev-parse', ref)).trim()
  await git('checkout', '-q', '--detach')
  const first = await headOf('minimap/csv')
  expect(await start()).toEqual({ head: first, existing: true })
  await commit('Vom anderen Rechner')
  await push()
  const newer = (await inTree('rev-parse', 'HEAD')).trim()
  expect(await start()).toEqual({ head: newer, existing: true })
  expect(await headOf('refs/heads/minimap/csv')).toBe(newer)
  // Beide Seiten haben Eigenes: Der Branch bleibt, wie er ist.
  await git('checkout', '-q', 'minimap/csv')
  await commit('Nur hier', repo)
  const own = await headOf('HEAD')
  await git('checkout', '-q', '--detach')
  expect(await start()).toEqual({ head: own, existing: true })
  await commit('Nur dort')
  await push()
  expect(await start()).toEqual({ head: own, existing: true, apart: true })
  expect(await headOf('refs/heads/minimap/csv')).toBe(own)
  // Ohne Branch hier zählt der Server; ohne beides nichts.
  await git('branch', '-qD', 'minimap/csv')
  expect(await start()).toEqual({ head: (await inTree('rev-parse', 'HEAD')).trim() })
  expect(await pulls.start(root, 'fehlt')).toBeUndefined()
  expect(await pulls.start(root, 'a..b')).toBeUndefined()
})
