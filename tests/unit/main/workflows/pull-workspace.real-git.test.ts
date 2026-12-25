/**
 * Der Worktree eines Pull Requests mit echtem Git (workflows/74): vorhanden, geändert, im Haupt-Checkout, neu angelegt
 * und beim zweiten Schritt, dazu der Abgleich mit `origin`. Alles in Wegwerf-Repositories; `origin` ist ein lokales
 * Bare-Repository, in dem ein anderer Rechner committet hat.
 */
import { realpath, writeFile } from 'node:fs/promises'
import * as v from 'valibot'
import { expect, it, vi } from 'vitest'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { sha256OfText } from '@src/main/adapters/node-hash'
import { gitWorkflow } from '@src/main/git'
import { createWorkflowGit } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import { startWorkflow } from '@src/shared/workflows/engine'
import { pullOriginSchema } from '@src/shared/workflows/pull-origin'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { memoryAppData } from '@tests/fakes/app-data'
import { realGitRepo } from '../git/real-git'

// Viele Aufrufe von Git je Fall; unter Last dauert jeder einige Zehntelsekunden.
vi.setConfig({ testTimeout: 60_000 })

const box = { x: 0, y: 0, width: 40, height: 40 }
const node: WorkflowNode = {
  ...box,
  id: 'job',
  kind: 'prompt',
  settings: { prompt: 'Setze um', completion: 'confirmation', rights: 'workspace' }
}
const definition: WorkflowDefinition = {
  id: 'wf',
  name: 'Test',
  version: 'v1',
  nodes: [{ ...box, id: 's', kind: 'start' }, node, { ...box, id: 'e', kind: 'end' }],
  lanes: [],
  flows: [
    { id: 'one', sourceId: 's', targetId: 'job' },
    { id: 'two', sourceId: 'job', targetId: 'e' }
  ]
}

async function setup() {
  const { repo, cli, git } = await realGitRepo()
  const root = absolutePath(repo)
  await git('config', 'user.name', 'Test')
  await git('config', 'user.email', 'test@example.invalid')
  await git('commit', '--allow-empty', '-m', 'Start')
  const origin = repo + '-origin.git'
  await git('branch', 'feature/2')
  await git('clone', '--bare', repo, origin)
  await git('remote', 'add', 'origin', origin)
  await git('branch', '-D', 'feature/2')
  /** Ein neuer Commit des Pull Requests von einem anderen Rechner; hier fehlt er bis zum Holen. */
  async function pushed() {
    const at = 'refs/heads/feature/2'
    const commit = ['commit-tree', at + '^{tree}', '-p', at, '-m', 'Vom anderen Rechner']
    const head = (await git('-C', origin, '-c', 'user.name=A', '-c', 'user.email=a@example.invalid', ...commit)).trim()
    await git('-C', origin, 'update-ref', at, head)
    return head
  }
  const tipOf = async (ref: string) => (await git('rev-parse', ref)).trim()
  const automatic = vi.fn(() => false)
  const dispose = vi.fn()
  const occupy = vi.fn<Parameters<typeof createWorkflowGit>[0]['occupy']>(async () => ({ dispose }))
  const slash = (path: string) => path.replaceAll('\\', '/')
  const made = repo + '-neu'
  const create = vi.fn<Parameters<typeof createWorkflowGit>[0]['create']>(async (at, base, _short, signal, pull) => {
    if (!pull) return undefined
    const run = await cli.addWorktree(at, { path: made, base, ...pull }, signal)
    return 'exitCode' in run && run.exitCode === 0 ? { path: made, branch: pull.branch } : undefined
  })
  const { prepareWorkspace } = createWorkflowGit({
    git: gitWorkflow(cli),
    data: jsonWorkflows(memoryAppData().appData),
    create,
    remove: async () => false,
    automatic,
    occupy,
    real: async (path) => slash(await realpath(path)),
    status: async () => null,
    hash: sha256OfText
  })
  const prepare = (runId: string, kind: 'execute' | 'resume' = 'execute', environment = root) => {
    const start = startWorkflow(definition, runId)
    if ('reason' in start || !start.commands[0]) throw new Error('Testlauf fehlt')
    const issued = start.commands[0]
    const pull = v.parse(pullOriginSchema, { number: '2', branch: 'feature/2' })
    return prepareWorkspace({
      environment,
      node,
      command: { ...issued, kind } as typeof issued,
      run: {
        definition,
        runId,
        pull,
        checkpoints: [{ sequence: 1, at: 0, kind: 'start', issued: [issued.invocationId], state: start.state }]
      }
    })
  }
  return { repo, git, made, origin, create, prepare, pushed, tipOf, automatic, occupy, dispose }
}

it('nimmt den vorhandenen sauberen Worktree des Branches und behält ihn trotz eigener Änderungen', async () => {
  const { repo, git, create, prepare } = await setup()
  const tree = repo + '-da'
  await git('worktree', 'add', '-b', 'feature/2', tree)
  expect(await prepare('a')).toEqual({ cwd: tree })
  await writeFile(tree + '/neu.txt', 'von der Session des Laufs')
  expect(await prepare('a')).toEqual({ cwd: tree })
  expect(await prepare('a', 'resume')).toEqual({ cwd: tree })
  // Für einen anderen Lauf sind es fremde Änderungen.
  expect(await prepare('b')).toEqual({ reason: 'worktree-changed' })
  expect(create).not.toHaveBeenCalled()
})

it('rührt einen Branch im Haupt-Checkout nicht an', async () => {
  const { git, create, prepare } = await setup()
  await git('switch', '-c', 'feature/2')
  expect(await prepare('a')).toEqual({ reason: 'branch-in-main' })
  expect(create).not.toHaveBeenCalled()
  expect((await git('branch', '--show-current')).trim()).toBe('feature/2')
})

it('legt nichts an, wenn der geöffnete Ordner selbst ein Worktree ist, und nennt das als Grund', async () => {
  const { repo, git, create, prepare } = await setup()
  await git('worktree', 'add', '-b', 'anderer', repo + '-offen')
  const opened = absolutePath(repo + '-offen')
  expect(await prepare('a', 'execute', opened)).toEqual({ reason: 'linked-checkout' })
  expect(create).not.toHaveBeenCalled()
  // Einen vorhandenen nimmt der Lauf auch von dort.
  await git('worktree', 'add', repo + '-da', 'feature/2')
  expect(await prepare('a', 'execute', opened)).toEqual({ cwd: repo + '-da' })
})

it('legt einen fehlenden Worktree vom lokalen Branch an', async () => {
  const { git, made, prepare } = await setup()
  await git('branch', 'feature/2')
  expect(await prepare('a')).toEqual({ cwd: made })
  expect((await git('-C', made, 'branch', '--show-current')).trim()).toBe('feature/2')
})

it('holt einen Branch, den es nur auf origin gibt, und sonst nichts', async () => {
  const { git, made, origin, prepare, pushed, tipOf } = await setup()
  const head = await pushed()
  await git('-C', origin, 'branch', 'fremd', head)
  await git('-C', origin, 'tag', 'v1', head)
  expect(await prepare('a')).toEqual({ cwd: made })
  expect(await tipOf('feature/2')).toBe(head)
  expect((await git('-C', made, 'rev-parse', 'HEAD')).trim()).toBe(head)
  expect(await git('for-each-ref', '--format=%(refname)', 'refs/remotes/origin/fremd', 'refs/tags')).toBe('')
})

it('arbeitet mit einem lokalen Branch weiter, der origin voraus ist', async () => {
  const { repo, git, prepare, tipOf } = await setup()
  const tree = repo + '-da'
  await git('worktree', 'add', '-b', 'feature/2', tree)
  await git('-C', tree, 'commit', '--allow-empty', '-m', 'Noch nicht gepusht')
  const local = await tipOf('feature/2')
  expect(await prepare('a')).toEqual({ cwd: tree })
  expect(await tipOf('feature/2')).toBe(local)
})

it('spult einen Branch vor, der nirgends ausgecheckt ist', async () => {
  const { git, made, prepare, pushed, tipOf } = await setup()
  await git('branch', 'feature/2')
  const head = await pushed()
  expect(await prepare('a')).toEqual({ cwd: made })
  expect(await tipOf('feature/2')).toBe(head)
  expect(await git('-C', made, 'status', '--porcelain')).toBe('')
})

it('spult den Worktree vor, den Minimap für einen früheren Lauf anlegte', async () => {
  const { git, made, prepare, pushed, occupy, dispose } = await setup()
  expect(await prepare('a')).toEqual({ cwd: made })
  const before = (await git('-C', made, 'rev-parse', 'HEAD')).trim()
  const head = await pushed()
  // Der Lauf, dem der Ordner schon gehört, bleibt auf seinem Stand.
  expect(await prepare('a')).toEqual({ cwd: made })
  expect((await git('-C', made, 'rev-parse', 'HEAD')).trim()).toBe(before)
  occupy.mockResolvedValueOnce({ reason: 'checkout-busy' })
  expect(await prepare('b')).toEqual({ reason: 'checkout-busy' })
  expect((await git('-C', made, 'rev-parse', 'HEAD')).trim()).toBe(before)
  expect(await prepare('b')).toEqual({ cwd: made })
  expect((await git('-C', made, 'rev-parse', 'HEAD')).trim()).toBe(head)
  expect(dispose).toHaveBeenCalledOnce()
  // Auch der übernommene Ordner bleibt einer von Minimap.
  const next = await pushed()
  expect(await prepare('c')).toEqual({ cwd: made })
  expect((await git('-C', made, 'rev-parse', 'HEAD')).trim()).toBe(next)
})

it('spult einen Worktree des Autopiloten vor', async () => {
  const { repo, git, prepare, pushed, tipOf, automatic } = await setup()
  await git('worktree', 'add', '-b', 'feature/2', repo + '-da')
  const head = await pushed()
  automatic.mockReturnValue(true)
  expect(await prepare('a')).toEqual({ cwd: repo + '-da' })
  expect(await tipOf('feature/2')).toBe(head)
})

it('fasst einen zurückliegenden Worktree des Nutzers nicht an, auch nicht nach einem früheren Lauf darin', async () => {
  const { repo, git, create, prepare, pushed, tipOf, occupy } = await setup()
  const tree = repo + '-da'
  await git('worktree', 'add', '-b', 'feature/2', tree)
  expect(await prepare('a')).toEqual({ cwd: tree })
  const before = await tipOf('feature/2')
  await pushed()
  expect(await prepare('b')).toEqual({ reason: 'branch-behind' })
  expect(await tipOf('feature/2')).toBe(before)
  expect(create).not.toHaveBeenCalled()
  expect(occupy).not.toHaveBeenCalled()
  // Holt ihn der Nutzer selbst nach, geht der wiederholte Schritt weiter.
  await git('-C', tree, 'merge', '--ff-only', 'origin/feature/2')
  expect(await prepare('b')).toEqual({ cwd: tree })
})

it.each([true, false])('rührt einen auseinandergelaufenen Branch nicht an (ausgecheckt: %s)', async (checkedOut) => {
  const { repo, git, create, prepare, pushed, tipOf, automatic } = await setup()
  automatic.mockReturnValue(true)
  const local = (await git('commit-tree', 'HEAD^{tree}', '-p', 'HEAD', '-m', 'Hier')).trim()
  await git('branch', 'feature/2', local)
  if (checkedOut) await git('worktree', 'add', repo + '-da', 'feature/2')
  await pushed()
  expect(await prepare('a')).toEqual({ reason: 'branch-diverged' })
  expect(await tipOf('feature/2')).toBe(local)
  expect(create).not.toHaveBeenCalled()
})

it('hält an, wenn das Holen scheitert, und versucht es beim Wiederholen erneut', async () => {
  const { git, made, origin, create, prepare, pushed, tipOf } = await setup()
  await git('branch', 'feature/2')
  const before = await tipOf('feature/2')
  const head = await pushed()
  await git('remote', 'set-url', 'origin', origin + '-fehlt')
  expect(await prepare('a')).toEqual({ reason: 'fetch-failed' })
  expect(await tipOf('feature/2')).toBe(before)
  expect(create).not.toHaveBeenCalled()
  await git('remote', 'set-url', 'origin', origin)
  expect(await prepare('a')).toEqual({ cwd: made })
  expect(await tipOf('feature/2')).toBe(head)
})

it('hält auch an, wenn es den Branch auf origin nicht mehr gibt, trotz lokalem Worktree', async () => {
  const { repo, git, origin, create, prepare } = await setup()
  await git('worktree', 'add', '-b', 'feature/2', repo + '-da')
  await git('-C', origin, 'branch', '-D', 'feature/2')
  expect(await prepare('a')).toEqual({ reason: 'fetch-failed' })
  expect(create).not.toHaveBeenCalled()
})
