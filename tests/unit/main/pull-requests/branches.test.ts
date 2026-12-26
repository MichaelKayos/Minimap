// Das Backlog aus Git (remote-control/32 bis 34, ADR 0061), mit echtem Git: Datensätze und Tickets aus Branches, die hier
// niemand ausgecheckt hat, der Stand eines zweiten Rechners über einen Git-Server und Branches ohne Pull Request.
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it as test, vi } from 'vitest'
import { createPullRequests } from '@src/main/pull-requests'
import { newRecord, writeRecord } from '@src/main/pull-requests/records'
import type { PullRequest } from '@src/shared/pull-requests'
import { exec, ok, repo } from './repo'

/** Ein Abgleich, den niemand abbricht. */
const still = new AbortController().signal
const ticket = (n: string) => `.scratch/shop/issues/${n}.md`
const record = (id: string, branch: string, more: Partial<PullRequest> = {}): Record<string, string> => ({
  [`.minimap/pull-requests/${id}.md`]: writeRecord({
    ...newRecord(id, { title: `Titel ${id}`, description: 'Text', branch, base: 'main', tickets: [], contextId: '' }),
    contextId: null,
    ...more
  })
})
const linked = (head: string): Partial<PullRequest> => ({
  platform: {
    kind: 'github',
    number: 7,
    url: 'https://github.com/org/shop/pull/7',
    repository: 'org/shop',
    draft: true,
    head,
    labels: [],
    author: 'kim'
  }
})

async function setup(folder: string) {
  const { root, parts } = await repo(folder)
  const git = async (cwd: string, ...args: string[]) =>
    (
      await exec('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', ...args], {
        cwd,
        windowsHide: true
      })
    ).stdout.trim()
  /** Schreibt und committet auf `branch` und kehrt nach main zurück. */
  async function commit(cwd: string, branch: string, contents: Record<string, string>): Promise<string> {
    const exists = await git(cwd, 'branch', '--list', branch)
    await git(cwd, 'switch', '-q', ...(exists ? [branch] : ['-c', branch]))
    for (const [path, text] of Object.entries(contents)) {
      await mkdir(dirname(join(cwd, path)), { recursive: true })
      await writeFile(join(cwd, path), text)
    }
    await git(cwd, 'add', '-A')
    await git(cwd, 'commit', '-q', '--allow-empty', '-m', branch)
    const head = await git(cwd, 'rev-parse', 'HEAD')
    await git(cwd, 'switch', '-q', 'main')
    return head
  }
  const service = createPullRequests(parts)
  const backlog = async () => ok(await service.backlog(root))
  const opened = async () => (await backlog()).items.filter((pr) => !pr.closed && !pr.merged)
  return { root, parts, git, commit, service, backlog, opened }
}
type Setup = Awaited<ReturnType<typeof setup>>

function it(name: string, work: (all: Setup, folder: string) => Promise<void>): void {
  test(
    name,
    async () => {
      const folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-zweige-')))
      try {
        await work(await setup(folder), folder)
      } finally {
        await rm(folder, { recursive: true, force: true })
      }
    },
    60_000
  )
}

it('liest einen Pull Request aus einem Branch, den niemand ausgecheckt hat, und ändert nichts', async (all) => {
  const { root, git, commit, service, opened } = all
  const head = await commit(root, 'feature/a', {
    ...record('pr-a', 'feature/a', { stage: 'design', blockers: ['#9'], tickets: [ticket('01-a'), ticket('02-b')] }),
    [ticket('01-a')]: '# 01: A\n\n**Status:** resolved\n',
    [ticket('02-b')]: '# 02: B\n\n**Status:** ready-for-agent\n\n## Abnahme\n'
  })
  const state = async () => [
    await git(root, 'for-each-ref'),
    await git(root, 'status', '--porcelain'),
    await git(root, 'worktree', 'list')
  ]
  const before = await state()
  const [pr, ...more] = await opened()
  expect(more).toEqual([])
  expect(pr).toMatchObject({
    id: 'pr-a',
    title: 'Titel pr-a',
    stage: 'design',
    blockers: ['#9'],
    local: false,
    worktree: null,
    commit: head
  })
  const tickets = await service.ticketsAt(root, 'projekt', pr!)
  expect(tickets?.map(({ path, ticket: read }) => [path, read?.title])).toEqual([
    [ticket('01-a'), expect.stringContaining('A')],
    [ticket('02-b'), expect.stringContaining('B')]
  ])
  expect(ok(await service.inspect(root, 'pr-a'))).toMatchObject({ head, dirty: false, commits: [expect.anything()] })
  expect(await state()).toEqual(before)
})

it('nimmt nur den Datensatz, der seinen Branch nennt, und fragt sonst main', async ({ root, commit, opened }) => {
  await commit(root, 'main', { ...record('pr-b', 'feature/b'), ...record('pr-c', 'feature/c', { title: 'Alt' }) })
  // b hat keinen eigenen Datensatz geändert; c ist dort weiter als auf main und fasst nebenbei den von b an.
  await commit(root, 'feature/b', {})
  await commit(root, 'feature/c', {
    ...record('pr-c', 'feature/c', { title: 'Neu', stage: 'in-review' }),
    ...record('pr-b', 'feature/b', { title: 'Falsch' })
  })
  const titles = Object.fromEntries((await opened()).map(({ id, title }) => [id, title]))
  expect(titles).toEqual({ 'pr-b': 'Titel pr-b', 'pr-c': 'Neu' })
})

it('hält für erledigt, was in main angekommen ist, auch mit „open“ im Datensatz', async (all) => {
  const { root, git, commit, backlog, opened } = all
  await commit(root, 'feature/da', record('pr-da', 'feature/da', linked('')))
  await git(root, 'merge', '-q', '--no-ff', '-m', 'Merge', 'feature/da')
  const head = await commit(root, 'feature/weg', { 'weg.txt': 'x' })
  await git(root, 'merge', '-q', '--no-ff', '-m', 'Merge', 'feature/weg')
  await git(root, 'branch', '-D', 'feature/weg')
  await commit(root, 'main', { ...record('pr-weg', 'feature/weg', linked(head)) })
  await commit(root, 'main', { ...record('pr-offen', 'feature/offen', linked('f'.repeat(40))) })
  // Nach einem Squash-Merge fehlt der gemeinsame Commit; dann zählt der Datensatz auf main.
  await commit(root, 'feature/squash', record('pr-squash', 'feature/squash'))
  await commit(root, 'main', record('pr-squash', 'feature/squash', { merged: true, closed: true }))
  expect((await opened()).map(({ id }) => id)).toEqual(['pr-offen'])
  expect((await backlog()).unassigned).toEqual([])
})

it('nennt Branches ohne Pull Request mit Abstand zu main, die jüngsten zuerst', async (all) => {
  const { root, git, commit, backlog } = all
  vi.stubEnv('GIT_COMMITTER_DATE', '2026-12-01T10:00:00Z')
  try {
    await commit(root, 'alt', {})
    vi.stubEnv('GIT_COMMITTER_DATE', '2026-12-02T10:00:00Z')
    await commit(root, 'neu', {})
    await commit(root, 'neu', {})
  } finally {
    vi.unstubAllEnvs()
  }
  await commit(root, 'main', {})
  await commit(root, 'mit', record('pr-mit', 'mit'))
  await git(root, 'branch', 'gemergt')
  expect((await backlog()).unassigned.map(({ name, at, ahead, behind }) => [name, at, ahead, behind])).toEqual([
    ['neu', Date.parse('2026-12-02T10:00:00Z'), 2, 1],
    ['alt', Date.parse('2026-12-01T10:00:00Z'), 1, 1]
  ])
})

it('holt beim Abgleich, was ein anderer Rechner gepusht hat, ohne GitHub und ohne die offene Ansicht zu entwerten', async ({
  root,
  parts,
  git,
  commit,
  service,
  backlog,
  opened
}, folder) => {
  const project = async () => {
    const bound = await parts.workContexts.projectId(root)
    if (!('value' in bound)) throw Error(bound.reason)
    return bound.value
  }
  const server = join(folder, 'server.git')
  const other = join(folder, 'anderer')
  await commit(root, 'feature/a', record('pr-a', 'feature/a'))
  await git(root, 'clone', '-q', '--bare', root, server)
  await git(root, 'remote', 'add', 'origin', server)
  await git(root, 'clone', '-q', server, other)
  await commit(other, 'feature/neu', {
    ...record('pr-neu', 'feature/neu', { tickets: [ticket('01-a')] }),
    [ticket('01-a')]: '# 01: A\n\n**Status:** resolved\n'
  })
  await git(other, 'switch', '-q', 'feature/a')
  const newer = await commit(other, 'feature/a', record('pr-a', 'feature/a', { title: 'Weiter' }))
  await git(other, 'push', '-q', 'origin', 'feature/a', 'feature/neu')

  const { revision } = await backlog()
  expect((await opened()).map(({ title }) => title)).toEqual(['Titel pr-a'])
  await service.refresh(root, true)
  expect(service.fetched(await project())).toEqual({ at: expect.any(Number) })
  expect(service.syncProblem(await project())).toBe('unsupported')
  const items = await opened()
  expect(items.map(({ title }) => title).sort()).toEqual(['Titel pr-neu', 'Weiter'])
  expect(items.find(({ id }) => id === 'pr-a')?.commit).toBe(newer)
  expect(await service.change(root, revision, { kind: 'favorite', id: 'pr-neu' })).toHaveProperty('value')
  expect((await opened()).find(({ id }) => id === 'pr-neu')?.favorite).toBe(true)
  // Ändern lässt sich der Datensatz erst in einer Arbeitskopie.
  const latest = await backlog()
  expect(await service.change(root, latest.revision, { kind: 'stage', id: 'pr-neu', stage: 'design' })).toEqual({
    reason: 'unsupported'
  })

  // Auch am Rechner genügt beim Abgleichen der Git-Server.
  await git(other, 'switch', '-q', 'main')
  await commit(other, 'feature/spaet', record('pr-spaet', 'feature/spaet'))
  await git(other, 'push', '-q', 'origin', 'feature/spaet')
  const synced = ok(await service.sync(root, still))
  expect(synced.items.map(({ id }) => id)).toContain('pr-spaet')

  // Der lokale Branch bleibt, wo er war; ein weggezogener Server ändert am Bekannten nichts.
  expect(await git(root, 'rev-parse', 'feature/a')).not.toBe(newer)
  await rm(server, { recursive: true, force: true })
  await createPullRequests(parts).refresh(root, true)
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60_000 })
  try {
    await service.refresh(root)
  } finally {
    vi.useRealTimers()
  }
  expect(service.fetched(await project())).toEqual({ at: expect.any(Number), failed: true })
  expect(await opened()).toHaveLength(3)
})

it('zeigt ihn mit GitHub einmal und behält Favorit und Notizen', async ({ root, parts, git, commit, service }) => {
  const head = await commit(root, 'feature/a', record('pr-a', 'feature/a'))
  await git(root, 'remote', 'add', 'origin', 'https://github.com/org/shop.git')
  const far = {
    ...newRecord('github-org--shop-7', {
      title: 'Von GitHub',
      description: '',
      branch: 'feature/a',
      base: 'main',
      tickets: [],
      contextId: ''
    })
  }
  Object.assign(far, { contextId: null, local: false, ...linked(head) })
  // Ohne Datensatz kennt ihn nur GitHub: Sein Branch zählt trotzdem nicht als einer ohne Pull Request.
  const bare = { ...far, id: 'github-org--shop-8', branch: 'feature/b', platform: { ...far.platform!, number: 8 } }
  await commit(root, 'feature/b', {})
  await commit(root, 'feature/lose', {})
  const { pullRequestGit } = parts.ports
  const branches = pullRequestGit.branches
  delete pullRequestGit.branches
  Object.assign(pullRequestGit, {
    fetch: undefined,
    sync: async () => ({ value: { items: [far, bare], login: 'kim' } })
  })
  const synced = ok(await service.sync(root, still))
  ok(await service.change(root, synced.revision, { kind: 'favorite', id: far.id }))
  pullRequestGit.branches = branches!
  const { items, unassigned } = ok(await service.backlog(root))
  expect(items).toMatchObject([
    { id: 'pr-a', title: 'Titel pr-a', favorite: true, platform: { number: 7 } },
    { id: 'github-org--shop-8', platform: { number: 8 } }
  ])
  expect(unassigned.map(({ name }) => name)).toEqual(['feature/lose'])
})

it('koppelt mit Azure DevOps nur ausdrücklich, nie über den Namen des Branches', async ({
  root,
  parts,
  commit,
  service
}) => {
  await commit(root, 'feature/a', record('pr-a', 'feature/a'))
  const input = { title: 'Fern', description: '', branch: 'feature/a', base: 'main', tickets: [], contextId: '' }
  const { platform } = linked('c'.repeat(40))
  const at = { ...platform!, kind: 'azure-devops' as const, repository: 'org/projekt/shop' }
  const far = { ...newRecord('azure-7', input), local: false, platform: at }
  Object.assign(parts.ports.pullRequestGit, { sync: async () => ({ value: { items: [far], login: 'kim' } }) })
  const { items } = ok(await service.sync(root, still))
  expect(items.map(({ id, platform: on }) => [id, on?.kind])).toEqual([
    ['pr-a', undefined],
    ['azure-7', 'azure-devops']
  ])
})
