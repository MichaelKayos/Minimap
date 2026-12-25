/**
 * Der Worktree nach dem Merge eines Pull Requests mit echtem Git (workflows/77): ein neuer Branch vom geholten
 * Zielbranch, ohne den gemergten Branch zu brauchen. Alles in Wegwerf-Repositories mit lokalem Bare-Repository als
 * `origin`.
 */
import { realpath } from 'node:fs/promises'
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
const opened = { kind: 'facts', minutes: 5, conditions: [{ kind: 'opened', branch: 'retro/pr-{{start.pr}}' }] }

function definitionOf(node: WorkflowNode): WorkflowDefinition {
  return {
    id: 'wf',
    name: 'Test',
    version: 'v1',
    settings: { startFields: [{ name: 'pr', type: 'string' }] },
    nodes: [{ ...box, id: 's', kind: 'start' }, node, { ...box, id: 'e', kind: 'end' }],
    lanes: [],
    flows: [
      { id: 'one', sourceId: 's', targetId: 'job' },
      { id: 'two', sourceId: 'job', targetId: 'e' }
    ]
  }
}

async function setup(completion: unknown = opened) {
  const { repo, cli, git } = await realGitRepo()
  const root = absolutePath(repo)
  await git('config', 'user.name', 'Test')
  await git('config', 'user.email', 'test@example.invalid')
  await git('commit', '--allow-empty', '-m', 'Start')
  const target = (await git('branch', '--show-current')).trim()
  const origin = repo + '-origin.git'
  await git('clone', '--bare', repo, origin)
  await git('remote', 'add', 'origin', origin)
  /** Der Merge auf GitHub: Der Zielbranch ist dort weiter, den Branch des Pull Requests gibt es nicht mehr. */
  const at = 'refs/heads/' + target
  const commit = ['commit-tree', at + '^{tree}', '-p', at, '-m', 'Merge']
  const head = (await git('-C', origin, '-c', 'user.name=A', '-c', 'user.email=a@example.invalid', ...commit)).trim()
  await git('-C', origin, 'update-ref', at, head)
  const tipOf = async (ref: string) => (await git('rev-parse', ref)).trim()
  const slash = (path: string) => path.replaceAll('\\', '/')
  const made = repo + '-neu'
  const create = vi.fn<Parameters<typeof createWorkflowGit>[0]['create']>(
    async (folder, base, _short, signal, pull) => {
      const branch = pull?.branch ?? 'minimap/neu'
      const run = await cli.addWorktree(folder, { path: made, base, branch }, signal)
      return 'exitCode' in run && run.exitCode === 0 ? { path: made, branch } : undefined
    }
  )
  const { prepareWorkspace } = createWorkflowGit({
    git: gitWorkflow(cli),
    data: jsonWorkflows(memoryAppData().appData),
    create,
    remove: async () => false,
    automatic: () => false,
    occupy: async () => ({ dispose: () => undefined }),
    real: async (path) => slash(await realpath(path)),
    status: async () => null,
    hash: sha256OfText
  })
  const node: WorkflowNode = {
    ...box,
    id: 'job',
    kind: 'prompt',
    settings: { prompt: 'Werte aus', completion, rights: 'workspace' }
  }
  const definition = definitionOf(node)
  const prepare = (runId: string, kind: 'execute' | 'resume' = 'execute', environment = root) => {
    const start = startWorkflow(definition, runId, { 'start.pr': '2' })
    if ('reason' in start || !start.commands[0]) throw new Error('Testlauf fehlt')
    const issued = start.commands[0]
    const pull = v.parse(pullOriginSchema, { number: '2', branch: 'feature/2', mergedInto: target })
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
  return { repo, git, target, head, origin, made, create, prepare, tipOf }
}

it('legt einen neuen Branch vom geholten Zielbranch an, auch wenn der lokale veraltet ist', async () => {
  const { git, target, head, made, prepare, tipOf, create } = await setup()
  const before = await tipOf(target)
  expect(await prepare('a')).toEqual({ cwd: made })
  expect((await git('-C', made, 'branch', '--show-current')).trim()).toBe('retro/pr-2')
  expect((await git('-C', made, 'rev-parse', 'HEAD')).trim()).toBe(head)
  expect(await tipOf(target)).toBe(before)
  // Der zweite Schritt und das Fortsetzen finden denselben Ordner.
  expect(await prepare('a')).toEqual({ cwd: made })
  expect(await prepare('a', 'resume')).toEqual({ cwd: made })
  expect(create).toHaveBeenCalledOnce()
})

it('arbeitet vom geholten Stand, auch wenn der lokale Zielbranch auseinanderlief', async () => {
  const { git, head, made, prepare } = await setup()
  await git('commit', '--allow-empty', '-m', 'Nur hier')
  expect(await prepare('a')).toEqual({ cwd: made })
  expect((await git('-C', made, 'rev-parse', 'HEAD')).trim()).toBe(head)
})

it('fasst einen vorhandenen lokalen Branch nicht an und geht weiter, sobald er weg ist', async () => {
  const { git, made, prepare, tipOf, create } = await setup()
  await git('branch', 'retro/pr-2')
  const before = await tipOf('retro/pr-2')
  expect(await prepare('a')).toEqual({ reason: 'branch-exists' })
  expect(await tipOf('retro/pr-2')).toBe(before)
  expect(create).not.toHaveBeenCalled()
  await git('branch', '-D', 'retro/pr-2')
  expect(await prepare('a')).toEqual({ cwd: made })
})

it('hält auch an, wenn es den neuen Branch nur auf origin gibt', async () => {
  const { git, origin, head, prepare, create } = await setup()
  await git('-C', origin, 'branch', 'retro/pr-2', head)
  expect(await prepare('a')).toEqual({ reason: 'branch-exists' })
  expect(create).not.toHaveBeenCalled()
})

it('hält an, wenn origin nicht zu erreichen ist', async () => {
  const { git, origin, prepare, create } = await setup()
  await git('remote', 'set-url', 'origin', origin + '-fehlt')
  expect(await prepare('a')).toEqual({ reason: 'fetch-failed' })
  expect(create).not.toHaveBeenCalled()
})

it('legt nichts an, wenn der geöffnete Ordner selbst ein Worktree ist', async () => {
  const { repo, git, create, prepare } = await setup()
  await git('worktree', 'add', '-b', 'anderer', repo + '-offen')
  expect(await prepare('a', 'execute', absolutePath(repo + '-offen'))).toEqual({ reason: 'linked-checkout' })
  expect(create).not.toHaveBeenCalled()
})

it('nimmt ohne genannten Branch den üblichen Namen', async () => {
  const { git, made, prepare } = await setup('confirmation')
  expect(await prepare('a')).toEqual({ cwd: made })
  expect((await git('-C', made, 'branch', '--show-current')).trim()).toBe('minimap/neu')
})
