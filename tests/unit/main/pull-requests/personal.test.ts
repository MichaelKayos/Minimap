import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import { createNativeFolders } from '@src/main/git/native-folders'
import { linkedFolders } from '@src/main/git/worktree-list'
import { pathPlatformFor } from '@src/shared/path-containment'
import { parseRecord } from '@src/shared/pull-request-record'
import { execFile } from 'node:child_process'
import { mkdtemp, mkdir, rm, writeFile, readFile, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createPullRequests } from '@src/main/pull-requests'
import { ensurePersonal } from '@src/main/pull-requests/personal'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWorkContexts } from '@src/main/work-contexts'
import { createPersonalGit } from '@src/main/adapters/git-cli/personal'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { memoryAppData } from '@tests/fakes/app-data'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { fakeGit } from '@tests/fakes/git'
import type { HostPlatform } from '@src/main/ports/host-platform'
import type { PrResult } from '@src/shared/pull-requests'
import { parseWorktreeList } from '@src/shared/git/worktree-output'

const exec = promisify(execFile)
const runGit: HostPlatform['runGit'] = async (args, options) => {
  try {
    return { ...(await exec('git', [...args], { cwd: options.cwd, windowsHide: true })), exitCode: 0 }
  } catch {
    return { reason: 'failed' }
  }
}
function ok<T>(reply: PrResult<T>): T {
  if ('reason' in reply) throw Error(reply.reason)
  return reply.value
}
async function repo(path: string) {
  const root = absolutePath(join(path, 'main'))
  await mkdir(root)
  const run = async (cwd: string, ...args: string[]) =>
    (
      await exec('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', ...args], {
        cwd,
        windowsHide: true
      })
    ).stdout
  await run(root, 'init', '-b', 'main')
  await run(root, 'commit', '--allow-empty', '-m', 'Start')
  const workContexts = createWorkContexts(memoryWorkContextStore(), nodeGitFiles)
  const git = fakeGit()
  const folders = async () => parseWorktreeList(await run(root, 'worktree', 'list', '--porcelain')) ?? []
  const platform = pathPlatformFor(process.platform)
  const cli = gitCliOn({ runGit })
  git.nativeFolders = createNativeFolders({
    platform,
    realPath: nodeGitFiles.realPath,
    directoryId: nodeGitFiles.directoryId,
    linked: (root) => linkedFolders(root, { cli, files: nodeGitFiles, platform }),
    occupied: async () => () => false,
    reserve: () => ({ dispose: vi.fn() })
  })
  git.workflow.listWorktrees = async () => ({ value: await run(root, 'worktree', 'list', '--porcelain') })
  const { appData } = memoryAppData()
  const unavailable = async () => ({ reason: 'unavailable' as const })
  const prPersonalGit = createPersonalGit(
    { runGit },
    async () => 'Luisa',
    () => 'local'
  )
  const parts = {
    git,
    files: environmentFiles,
    prProfile: jsonPullRequests(appData),
    workflows: jsonWorkflows(appData),
    workContexts,
    ports: {
      prPersonalGit,
      pullRequestGit: {
        inspect: unavailable,
        run: unavailable,
        sync: unavailable,
        watched: unavailable,
        claims: unavailable,
        fastlane: unavailable
      }
    }
  }
  const service = createPullRequests(parts)
  return { root, parts, run, folders, ensure: () => ensurePersonal(parts, root, service) }
}

it('stellt ein persönliches Ziel einmal bereit, zieht nur saubere Kopien vor und schützt eigene Commits', async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-personal-')))
  try {
    const { root, parts, run, folders, ensure } = await repo(folder)
    const [a, b] = await Promise.all([ensure(), ensure()])
    const first = ok(a)
    expect(ok(b).pr.id).toBe(first.pr.id)
    expect(first.pr).toMatchObject({ branch: 'workspaces/Luisa', base: 'main', platform: null })
    const workspace = first.pr.worktree!
    expect(workspace).not.toBe(root)
    const source = await readFile(join(workspace, '.minimap', 'pull-requests', first.pr.id + '.md'), 'utf8')
    expect(parseRecord(source)?.item).toMatchObject({
      id: first.pr.id,
      branch: 'workspaces/Luisa',
      base: 'main',
      platform: null,
      contextId: first.pr.contextId
    })
    const listed = await parts.git.nativeFolders.list(root)
    expect(listed).toMatchObject({ value: [{ path: root }, { path: workspace, busy: false }] })
    expect(await parts.workContexts.assignments(root)).toMatchObject({
      value: [{ path: workspace, contextId: first.pr.contextId, status: 'present' }]
    })
    expect(await folders()).toHaveLength(2)
    expect((await run(root, 'status', '--porcelain')).trim()).toBe('')
    await run(root, 'commit', '--allow-empty', '-m', 'Neue Basis')
    expect(ok(await ensure()).sync).toBe('advanced')
    expect(ok(await ensure()).sync).toBe('current')
    await run(workspace, 'commit', '--allow-empty', '-m', 'Eigene Arbeit')
    expect(ok(await ensure()).sync).toBe('ahead')
    await run(root, 'commit', '--allow-empty', '-m', 'Weitere Basis')
    const head = await run(workspace, 'rev-parse', 'HEAD')
    expect(ok(await ensure()).sync).toBe('diverged')
    await writeFile(join(workspace, 'untracked.txt'), 'behalten')
    expect(ok(await ensure()).sync).toBe('dirty')
    const lease = await parts.git.nativeFolders.claimWriter(root, absolutePath(workspace), { kind: 'chat' })
    if ('reason' in lease) throw Error(lease.reason)
    try {
      expect(ok(await ensure()).sync).toBe('busy')
    } finally {
      lease.value.dispose()
    }
    expect(await run(workspace, 'rev-parse', 'HEAD')).toBe(head)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 120000)

it('nimmt die Konfiguration je Worktree an und lehnt ab, was darin fremde Programme startet (native-pull-requests/26)', async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-personal-config-')))
  try {
    const { root, parts, run, ensure, folders } = await repo(folder)
    const adapter = parts.ports.prPersonalGit
    const refused = { reason: 'unsafe-config' }
    // Eine Einstellung nur für den Hauptordner: Git legt dafür `.git/config.worktree` an.
    await run(root, 'config', 'extensions.worktreeConfig', 'true')
    await run(root, 'config', '--worktree', 'filter.fremd.smudge', 'false')
    expect(await ensure()).toEqual(refused)
    expect(await folders()).toHaveLength(1)
    await run(root, 'config', '--worktree', '--unset', 'filter.fremd.smudge')
    await run(root, 'config', 'merge.fremd.driver', 'false')
    expect(await ensure()).toEqual(refused)
    await run(root, 'config', '--unset', 'merge.fremd.driver')

    const { pr } = ok(await ensure())
    const workspace = absolutePath(pr.worktree!)
    const advance = () => adapter.advance(workspace, pr.branch!, pr.id, () => true)
    expect(await advance()).toEqual({ value: 'current' })
    await run(workspace, 'config', '--worktree', 'filter.fremd.clean', 'false')
    expect(await advance()).toEqual(refused)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 90000)

it('nimmt die Konfiguration je Worktree auch ohne eigene Datei an und lehnt eine unlesbare Liste ab', async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-personal-config-')))
  try {
    const { root, run } = await repo(folder)
    await run(root, 'config', 'extensions.worktreeConfig', 'true')
    const listing = (stdout: string) =>
      createPersonalGit(
        {
          runGit: async (args, options) =>
            args.includes('--list') ? { stdout, stderr: '', exitCode: 0 } : runGit(args, options)
        },
        async () => 'Luisa'
      )
    for (const odd of ['local\0core.bare', 'anders\0core.bare\0', 'local\0core.bare\0local\0'])
      expect(await listing(odd).checkout(root, 'Luisa')).toEqual({ reason: 'unavailable' })
    expect(await createPersonalGit({ runGit }, async () => 'Luisa').checkout(root, 'Luisa')).toHaveProperty('value')
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 60000)

it('verwendet ohne GitHub einen sicheren lokalen Namen', async () => {
  const adapter = createPersonalGit(
    { runGit },
    async () => undefined,
    () => 'Ada Lovelace'
  )
  expect(await adapter.username()).toBe('Ada-Lovelace')
})

it('behält nach Neustart den eingerichteten Stand auch bei geändertem Login und schützt die geänderte Draft-Datei', async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-workspace-')))
  try {
    const { root, parts, run, ensure, folders } = await repo(folder)
    const { pr } = ok(await ensure())
    const login = vi.fn(async () => 'anders')
    const restarted = { ...parts, ports: { ...parts.ports, prPersonalGit: createPersonalGit({ runGit }, login) } }
    const resume = () => ensurePersonal(restarted, root, createPullRequests(restarted))
    expect(ok(await resume())).toMatchObject({ username: 'Luisa', pr: { id: pr.id, contextId: pr.contextId } })
    expect(login).not.toHaveBeenCalled()
    expect(await folders()).toHaveLength(2)
    await writeFile(join(pr.worktree!, '.minimap', 'pull-requests', pr.id + '.md'), '\nNotiz', { flag: 'a' })
    await run(root, 'commit', '--allow-empty', '-m', 'Basis')
    expect(ok(await resume()).sync).toBe('dirty')
    parts.workContexts.assignments = async () => ({ value: [] })
    expect(await resume()).toEqual({ reason: 'conflict' })
    restarted.ports.prPersonalGit.checkout = async () => ({ reason: 'unsupported' })
    expect(await resume()).toEqual({ reason: 'unavailable' })
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 90000)

it('verweigert ungültige Branch-Namen, fehlendes main und ein fremd belegtes Hauptverzeichnis', async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-no-main-')))
  try {
    const { root, parts, run, ensure, folders } = await repo(folder)
    const adapter = parts.ports.prPersonalGit
    expect(await adapter.checkout(root, '../../a')).toEqual({ reason: 'invalid' })
    expect(await adapter.checkout(absolutePath(folder), 'Tester')).toEqual({ reason: 'unsupported' })
    await run(root, 'checkout', '-b', 'workspaces/Luisa')
    expect(await ensure()).toEqual({ reason: 'conflict' })
    await run(root, 'branch', '-m', 'main', 'trunk')
    expect(await ensure()).toEqual({ reason: 'missing' })
    expect(await folders()).toHaveLength(1)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 60000)

it('verwendet bei fehlgeschlagener Kontoabfrage den lokalen Benutzernamen ohne Pfadanteile', async () => {
  const adapter = createPersonalGit(
    { runGit },
    async () => Promise.reject(Error()),
    () => 'DOMAIN\\Ada Test'
  )
  expect(await adapter.username()).toBe('DOMAIN-Ada-Test')
})

it('bindet ohne GitHub einen bereits vorhandenen persönlichen Branch an genau einen Entwurf', async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-workspace-existing-')))
  try {
    const { root, parts, run, ensure, folders } = await repo(folder)
    parts.ports.prPersonalGit = createPersonalGit(
      { runGit },
      async () => undefined,
      () => 'Local User'
    )
    await run(root, 'branch', 'workspaces/Local-User')
    const first = ok(await ensure())
    const reopened = ok(await ensurePersonal(parts, root, createPullRequests(parts)))
    expect(first).toMatchObject({
      username: 'Local-User',
      sync: 'current',
      pr: { branch: 'workspaces/Local-User', platform: null }
    })
    expect(reopened.pr.id).toBe(first.pr.id)
    expect(await folders()).toHaveLength(2)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 90000)

it('sperrt bei Git-Timeout auch Unterordner eines Repositorys und verknüpfte Worktrees', async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-workspace-timeout-')))
  try {
    const adapter = createPersonalGit({ runGit: async () => ({ reason: 'timeout' }) }, async () => undefined)
    const child = join(folder, 'unterordner')
    await mkdir(child)
    await writeFile(join(folder, '.git'), 'gitdir: ../main/.git/worktrees/test')
    for (const path of [folder, child]) {
      expect(await adapter.checkout(absolutePath(path), 'Tester')).toEqual({ reason: 'unavailable' })
    }
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
})
