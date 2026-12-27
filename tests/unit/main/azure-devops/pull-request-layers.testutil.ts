/**
 * Aufbau durch alle Schichten für Pull Requests von Azure DevOps (azure-devops/10 und 11): Dienst, echtes Git,
 * Datensatz; `az` ist gefälscht. `git push` ist hier nie zu prüfen: `origin` nennt die Adresse des echten Dienstes.
 */
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, vi } from 'vitest'
import { createAzurePullRequests } from '@src/main/azure-devops'
import { createPullRequests, sourcePlatform } from '@src/main/pull-requests'
import type { AbsolutePath } from '@src/shared/brands'
import type { PrRemote } from '@src/shared/pr-remote'
import type { PrAction } from '@src/shared/pull-requests'
import { fakeAzureDevOps, fakeAzureWrites } from '@tests/fakes/azure-devops'
import { exec, ok, repo } from '../pull-requests/repo'

export const AZURE = 'https://dev.azure.com/nordlicht/App/_git/app'
export const REPOSITORY = 'nordlicht/App/app'

let folder: string
/** Der Ordner des laufenden Tests. */
export const testFolder = () => folder
beforeEach(async () => {
  folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-az-pair-')))
  // Eigene Einstellungen (etwa `filter.lfs`) verböten jeden lokalen Merge und verdeckten, was hier zu prüfen ist.
  const config = join(folder, 'gitconfig')
  await writeFile(config, '')
  vi.stubEnv('GIT_CONFIG_GLOBAL', config)
  vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1')
})
afterEach(() => vi.unstubAllEnvs())
afterEach(() => rm(folder, { recursive: true, force: true, maxRetries: 5 }))

export async function setup() {
  const { root, parts, contextId } = await repo(folder)
  const git = async (...args: string[]) => (await exec('git', args, { cwd: root, windowsHide: true })).stdout.trim()
  await git('remote', 'add', 'origin', AZURE)
  const azure = fakeAzureDevOps()
  const writes = fakeAzureWrites()
  // Die Verbindung schreibt den Namen anders als `origin`: Der Dienst unterscheidet Groß- und Kleinschreibung nicht.
  const place: { connection: { organization: string; project: string } | undefined; off?: boolean } = {
    connection: { organization: 'Nordlicht', project: 'app' }
  }
  const source = createAzurePullRequests({
    azure,
    writes,
    pause: async () => undefined,
    readOrigin: () => git('remote', 'get-url', 'origin'),
    confirmed: async () => place.connection && { connection: place.connection }
  })
  const port = parts.ports.pullRequestGit.withPlatform!((env) =>
    sourcePlatform(() => (place.off ? undefined : source), env as AbsolutePath)
  )
  parts.git.nativeFolders.claimWriter = async () => ({ value: { dispose: () => undefined } })
  const open = () => createPullRequests({ ...parts, ports: { pullRequestGit: port } })
  const service = open()
  const input = { title: 'CSV', description: 'Lokal', branch: 'feature/csv', base: 'main', tickets: [], contextId }
  const { id, worktree } = ok(await service.create(root, input))
  const file = join(worktree!, '.minimap', 'pull-requests', id + '.md')
  await writeFile(file, (await readFile(file, 'utf8')).replace('assignees: []', 'assignees: [Kim, Rae]'))
  const at = ['-C', worktree!, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid']
  const commit = async () => {
    await git(...at, 'add', '-A')
    await git(...at, 'commit', '-q', '-m', 'CSV')
    return git('rev-parse', 'feature/csv')
  }
  const head = await commit()
  const base = await git('rev-parse', 'main')
  azure.account.mockResolvedValue({ value: { id: 'ich', name: 'Kim' } })
  azure.branchTip.mockResolvedValue({ value: base })
  azure.pullRequestThreads.mockResolvedValue({ value: [] })
  azure.pullRequest.mockResolvedValue({
    value: {
      number: 12,
      title: 'CSV',
      description: 'Fern',
      status: 'active',
      draft: false,
      source: 'refs/heads/feature/csv',
      target: 'refs/heads/main',
      head,
      author: { id: 'andere', name: 'Alex Süd' },
      reviewers: [],
      labels: [],
      repository: 'app',
      project: 'App',
      fork: false
    }
  })
  const change = async (action: PrAction) => service.change(root, ok(await service.list(root)).revision, action)
  const remote = (request: PrRemote) => change({ kind: 'remote', id, request })
  const record = () => readFile(file, 'utf8')
  const item = async () => ok(await service.list(root)).items.find((pr) => pr.id === id)
  const calls = () =>
    [...Object.values(azure), ...Object.values(writes)].reduce((sum, { mock }) => sum + mock.calls.length, 0)
  const pair = { op: 'pair', repository: REPOSITORY, number: 12, head, base } as const
  const version = { repository: REPOSITORY, number: 12, head, login: 'Kim', account: 'ich' }
  const merge = { kind: 'merge', id, head, base } as const
  return {
    parts,
    commit,
    port,
    open,
    root,
    git,
    service,
    azure,
    writes,
    place,
    file,
    change,
    remote,
    record,
    item,
    calls,
    pair,
    version,
    merge,
    id,
    worktree: dirname(dirname(dirname(file)))
  }
}
