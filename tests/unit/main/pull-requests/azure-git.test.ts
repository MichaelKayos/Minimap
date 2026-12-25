/** Ein PR von Azure DevOps am echten Git (azure-devops/06): Plattform nach `origin`, fehlende Commits, kein Schreiben. */
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createGitHubClient } from '@src/main/adapters/github-cli'
import { createPullRequestGit } from '@src/main/adapters/git-cli/pr-git'
import { sourcePlatform } from '@src/main/pull-requests'
import type { AbsolutePath } from '@src/shared/brands'
import type { PullRequest } from '@src/shared/pull-requests'
import { repository } from '../adapters/git-cli/native-publish.testutil'

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 })
const AZURE = 'https://dev.azure.com/nordlicht/App/_git/app'

let repo: Awaited<ReturnType<typeof repository>>
let remote: string
const git = async (...args: string[]) => (await repo.git(args)).stdout.trim()
beforeEach(async () => {
  repo = await repository()
  remote = join(repo.cwd, 'dienst')
  await repo.git(['clone', '-q', '--bare', '.', remote])
  await git('remote', 'add', 'origin', AZURE)
})
afterEach(async () => {
  await rm(remote, { recursive: true, force: true, maxRetries: 5 })
  await repo.dispose()
})

/** Einen Commit, den nur der Dienst kennt. */
async function onlyRemote() {
  const at = ['-C', remote, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid']
  const tree = await git('-C', remote, 'rev-parse', 'main^{tree}')
  const base = await git('-C', remote, 'rev-parse', 'main')
  const head = await git(...at, 'commit-tree', tree, '-p', base, '-m', 'Fern')
  await git('-C', remote, 'update-ref', 'refs/heads/feature/fern', head)
  return { head, base }
}

function setup(head: string, base: string, provided = true) {
  const pr: PullRequest = {
    id: 'azure',
    title: 'Fern',
    description: '',
    stage: null,
    assignees: [],
    branch: 'feature/fern',
    base: 'main',
    worktree: null,
    contextId: null,
    platform: {
      kind: 'azure-devops',
      number: 12,
      url: '',
      draft: false,
      head,
      labels: [],
      author: 'Alex',
      repository: 'nordlicht/App/app'
    },
    merged: false,
    closed: false,
    blockers: [],
    tickets: [],
    favorite: false,
    notes: [],
    approval: null,
    local: false
  }
  const calls: string[][] = []
  const gh = vi.fn(async () => undefined)
  const list = vi.fn(async (_input: { numbers: readonly number[] }) => ({ value: { items: [pr], login: 'Kim' } }))
  const source = {
    list,
    inspect: async () => ({ value: { pr, base, messages: [], login: 'Kim', checks: { items: [], complete: true } } }),
    pair: async () => ({ value: pr }),
    interact: async () => ({ value: null }),
    account: async () => ({ value: { login: 'Kim', account: 'ich' } }),
    publish: async () => ({ value: pr }),
    merge: async () => ({ value: null }),
    cancel: async () => ({ value: undefined })
  }
  const port = createPullRequestGit(
    {
      runGit: async (args) => {
        calls.push([...args])
        // Der Dienst ist hier ein Ordner; das Protokoll dafür ist in der App gesperrt.
        const local = args.map((arg) =>
          arg === AZURE && args.includes('fetch')
            ? remote
            : arg === 'protocol.allow=never'
              ? 'protocol.allow=always'
              : arg
        )
        try {
          return { ...(await repo.git(local)), exitCode: 0 }
        } catch {
          return { reason: 'failed' }
        }
      }
    },
    createGitHubClient(gh)
  ).withPlatform!((env) => sourcePlatform(() => (provided ? source : undefined), env as AbsolutePath))
  return { port, pr, calls, gh, list }
}

it('nimmt die Plattform aus origin; GitHub wird für Azure DevOps nie gefragt', async () => {
  const { head, base } = await onlyRemote()
  const { port, pr, gh } = setup(head, base)
  expect(await port.platform?.(repo.cwd)).toBe('azure-devops')
  expect(await port.sync(repo.cwd)).toEqual({ value: { items: [pr], login: 'Kim' } })
  await port.inspect(repo.cwd, pr)
  expect(gh).not.toHaveBeenCalled()
  await git('remote', 'set-url', 'origin', 'https://github.com/x/y.git')
  expect(await port.platform?.(repo.cwd)).toBe('github')
  expect(await port.inspect(repo.cwd, pr)).toEqual({ reason: 'unsupported' })
})
it('liest nur gekoppelte PRs des Repositorys aus origin einzeln nach', async () => {
  const { head, base } = await onlyRemote()
  const { port, list } = setup(head, base)
  await port.sync(repo.cwd, undefined, [
    { kind: 'azure-devops', repository: 'Nordlicht/app/App', number: 5 },
    { kind: 'azure-devops', repository: 'nordlicht/App/anders', number: 6 },
    { kind: 'github', repository: 'x/y', number: 7 }
  ])
  expect(list.mock.calls[0]?.[0].numbers).toEqual([5])
})
it('liest und holt nichts für einen PR eines anderen Repositorys', async () => {
  const { head, base } = await onlyRemote()
  const { port, pr, calls } = setup(head, base)
  await git('remote', 'set-url', 'origin', 'https://dev.azure.com/anders/App/_git/app')
  expect(await port.inspect(repo.cwd, pr)).toEqual({ reason: 'stale' })
  expect(await port.fetchCommits?.(repo.cwd, pr)).toEqual({ reason: 'stale' })
  expect(calls.some((args) => args.includes('fetch'))).toBe(false)
})
it('zeigt keinen leeren Vergleich, wenn das Ziel den PR schon enthält', async () => {
  const { base } = await onlyRemote()
  const { port, pr } = setup(base, base)
  await git('commit', '-q', '--allow-empty', '-m', 'Weiter')
  await git('update-ref', 'refs/remotes/origin/main', await git('rev-parse', 'HEAD'))
  expect(await port.local?.(repo.cwd, pr)).toEqual({ reason: 'no-diff' })
})
it('holt fehlende Commits nur auf Wunsch und ändert dabei keinen Branch', async () => {
  const { head, base } = await onlyRemote()
  const { port, pr, calls } = setup(head, base)
  expect(await port.inspect(repo.cwd, pr)).toMatchObject({ value: { diffMissing: true, head, base } })
  expect(await port.local?.(repo.cwd, pr)).toEqual({ reason: 'no-diff' })
  expect(calls.some((args) => args.includes('fetch'))).toBe(false)
  const refs = await git('for-each-ref')
  const branch = await git('symbolic-ref', 'HEAD')
  expect(await port.fetchCommits?.(repo.cwd, pr)).toEqual({ value: true })
  expect(await git('for-each-ref')).toBe(refs)
  expect(await git('symbolic-ref', 'HEAD')).toBe(branch)
  const fetched = calls.find((args) => args.includes('fetch'))
  expect(fetched).toEqual(expect.arrayContaining(['protocol.allow=never', 'credential.interactive=false', AZURE]))
  const after = await port.inspect(repo.cwd, pr)
  expect(after).toMatchObject({ value: { commits: [expect.stringContaining('Fern')] } })
  expect(after).not.toHaveProperty('value.diffMissing')
})
it('nennt einen Diff, der sich nicht holen lässt', async () => {
  const { base } = await onlyRemote()
  const { port, pr } = setup('c'.repeat(40), base)
  expect(await port.fetchCommits?.(repo.cwd, pr)).toEqual({ reason: 'no-diff' })
})
it('holt nichts für einen Namen, der kein Branch ist', async () => {
  const { head, base } = await onlyRemote()
  const { port, pr, calls } = setup(head, base)
  expect(await port.fetchCommits?.(repo.cwd, { ...pr, branch: '--upload-pack=x' })).toEqual({ reason: 'invalid' })
  expect(calls.some((args) => args.includes('fetch'))).toBe(false)
})
it.each(['merge', 'push', 'publish'] as const)('lehnt %s ab, und nichts verlässt den Rechner', async (kind) => {
  const { head, base } = await onlyRemote()
  for (const provided of [true, false]) {
    const { port, pr, calls, gh } = setup(head, base, provided)
    const action = { kind, id: pr.id, head, base, repository: 'nordlicht/App/app', login: 'Kim' } as const
    const write = kind === 'merge' ? { ...action, kind, strategy: 'merge' as const } : { ...action, kind }
    expect(await port.run(repo.cwd, pr, write)).toHaveProperty('reason')
    expect(await port.run(repo.cwd, { ...pr, platform: null, local: true, branch: 'main' }, write)).toHaveProperty(
      'reason'
    )
    expect(calls.some((args) => args.includes('push') || args.includes('merge-tree'))).toBe(false)
    expect(gh).not.toHaveBeenCalled()
  }
})
