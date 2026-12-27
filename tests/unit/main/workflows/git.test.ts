import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { pullOriginSchema } from '@src/shared/workflows/pull-origin'
import * as v from 'valibot'
import { isRecord } from '@src/shared/util/as-object'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gitEnvironment, spawnGit } from '@src/main/adapters/platform/git-launch'
import { sha256OfText } from '@src/main/adapters/node-hash'
import { describe, it, expect, vi, onTestFinished } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { startWorkflow } from '@src/shared/workflows/engine'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { createWorkflowGit, type WorkflowExecution } from '@src/main/workflows'
import { gitWorkflow } from '@src/main/git'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { memoryFiles } from '@tests/fakes/memory-files'
import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import { workflowIsolation } from '@src/shared/workflows/git'
import type { AppData } from '@src/main/ports/app-data'
import type { CheckoutStatus } from '@src/shared/git/checkout-status'

const root = absolutePath('/project')
const tree = absolutePath('/tree')
const hash = 'a'.repeat(40)
const tip = 'b'.repeat(40)
const box = { x: 0, y: 0, width: 40, height: 40 }
function execution(target: string): WorkflowExecution {
  const settings = { rights: 'full', action: { kind: 'git', target, message: 'Test' }, completion: 'result' }
  const node: WorkflowNode = { ...box, id: 'job', kind: 'service', settings }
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
  const start = startWorkflow(definition, 'run')
  if ('reason' in start || !start.commands[0]) throw new Error('Testlauf fehlt')
  const command = start.commands[0]
  return {
    environment: root,
    cwd: tree,
    node,
    command,
    secrets: new Map(),
    run: {
      definition,
      runId: 'run',
      checkpoints: [{ sequence: 1, at: 0, kind: 'start', issued: [command.invocationId], state: start.state }]
    }
  }
}
function setup() {
  let stored: Record<string, unknown> | undefined
  const data: Pick<AppData, 'read' | 'update'> = {
    read: () => ({ ok: true, value: stored }),
    update: (_, apply) => {
      const next = apply(stored)
      if (next === undefined) return { ok: false, reason: 'unchanged' }
      if (!isRecord(next)) throw new Error('Ungültige Testdaten')
      stored = next
      return { ok: true }
    }
  }
  const cli = fakeGitCli({
    head: gitOutput(hash),
    currentBranch: gitOutput('demo'),
    workflowTip: gitOutput(tip),
    workflowIndex: gitOutput('index'),
    workflowSafe: gitOutput('', 1),
    workflowMerge: gitOutput(''),
    workflowRebase: gitOutput(''),
    workflowCommit: gitOutput(''),
    changedFiles: gitOutput(''),
    listIgnored: gitOutput(''),
    listWorktrees: gitOutput(
      'worktree /project\nHEAD ' +
        hash +
        '\nbranch refs/heads/main\n\nworktree /tree\nHEAD ' +
        hash +
        '\nbranch refs/heads/demo\n\n'
    )
  })
  const status: CheckoutStatus = { changes: 0, conflicts: 0, operation: null, ahead: 0, behind: 0 }
  const create = vi.fn(async () => ({ path: tree, branch: 'demo' }))
  const remove = vi.fn(async () => true)
  const parts = {
    git: gitWorkflow(cli),
    data: jsonWorkflows(data),
    create,
    remove,
    automatic: () => false,
    occupy: async () => ({ dispose: () => undefined }),
    real: async (path: string) => path,
    status: async () => status,
    hash: memoryFiles({}).hash.sha256OfText
  }
  return { ...createWorkflowGit(parts), parts, cli, status, create, remove }
}

it.each([
  ['liegt zurück', 0, 1, { cwd: tree }, tip],
  ['ist voraus', 1, 0, { cwd: tree }, hash],
  ['lief auseinander', 1, 1, { reason: 'branch-diverged' }, undefined]
] as const)(
  'beginnt parallele Äste am geholten Stand des Pull Requests: lokal %s',
  async (_, behind, ahead, expected, base) => {
    const { parts, create } = setup()
    const cli = fakeGitCli({
      workflowSafe: gitOutput('', 1),
      workflowTip: gitOutput(hash),
      remoteTip: gitOutput(tip),
      fetchBranch: gitOutput(''),
      isMerged: (_repo, branch) => gitOutput('', branch === hash ? behind : ahead),
      listWorktrees: gitOutput(
        `worktree /project\nHEAD ${hash}\nbranch refs/heads/main\n\nworktree /tree\nHEAD ${tip}\nbranch refs/heads/demo\n\n`
      )
    })
    const { prepareWorkspace } = createWorkflowGit({ ...parts, git: gitWorkflow(cli) })
    const input = execution('commit')
    input.run.pull = v.parse(pullOriginSchema, { number: '2', branch: 'feature/2' })
    for (const { state } of input.run.checkpoints)
      for (const token of state.tokens) token.forks = [{ id: 1, count: 2, branch: 'one' }]
    // Zwei Äste zugleich: ein Holen, denn zwei stritten um dieselbe Referenz.
    const both = await Promise.all([prepareWorkspace(input), prepareWorkspace(input)])
    expect(both[0]).toEqual(expected)
    expect(cli.calls.filter(({ command }) => command === 'fetchBranch')).toHaveLength(1)
    expect(create.mock.calls.map((call: unknown[]) => call[1])).toEqual(base ? [base] : [])
  }
)

it('legt die isolierte Wiederholung am geprüften Commit statt am HEAD des Hauptordners an', async () => {
  const { create, prepareWorkspace } = setup()
  const input = execution('commit')
  input.run.review = {
    id: 'wf',
    version: 'v1',
    index: 0,
    path: '.scratch/demo/issues/01-test.md',
    hash: 'v1',
    head: tip
  }
  await prepareWorkspace(input)
  expect(create).toHaveBeenCalledWith(root, tip, expect.any(String), undefined)
})

/** Testet den geprüften Workflow bis zum tatsächlichen Referenzwechsel in einem eigenen Repository. */
async function commitRace() {
  const cwd = absolutePath(await mkdtemp(join(tmpdir(), 'workflow-commit-')))
  onTestFinished(() => rm(cwd, { recursive: true, force: true, maxRetries: 3 }))
  const env = gitEnvironment({
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key))),
    GIT_CONFIG_GLOBAL: join(cwd, 'empty-config'),
    GIT_CONFIG_NOSYSTEM: '1',
    HOME: cwd
  })
  const run = (args: readonly string[]) => spawnGit('git', args, { cwd, timeoutMs: 10000, env })
  const git = async (...args: string[]) => {
    const result = await run(args)
    if ('reason' in result || result.exitCode !== 0) throw Error(args.join(' '))
    return result.stdout.trim()
  }
  await git('init', '-q', '-b', 'test+lokal')
  await git('config', 'user.name', 'Test')
  await git('config', 'user.email', 'test@example.invalid')
  await git('-c', 'core.hooksPath=', 'commit', '--allow-empty', '-qm', 'Vorher')
  const parent = await git('rev-parse', 'HEAD')
  const stage = async (name: string) => {
    await writeFile(join(cwd, name), name)
    await git('add', '--', name)
  }
  await stage('A')
  const treeA = await git('write-tree')
  const before = vi.fn<(args: readonly string[]) => Promise<void>>(async () => {})
  const cli = gitCliOn({
    runGit: async (args) => {
      await before(args)
      return run(args)
    }
  })
  const { executor } = createWorkflowGit({ ...setup().parts, git: gitWorkflow(cli), hash: sha256OfText })
  const input = { ...execution('commit:HEAD'), cwd, environment: cwd }
  const answer = (await executor.execute(input)).value
  if (answer.kind !== 'ask') throw Error('Rückfrage fehlt')
  const resume = {
    ...input,
    command: { ...input.command, kind: 'resume' as const, answer: 'confirm' },
    questionId: answer.questionId
  }
  const allowed = vi.fn(async () => true)
  return {
    git,
    parent,
    treeA,
    before,
    stage,
    allowed,
    submit: async () => (await executor.execute({ ...resume, stillAllowed: allowed })).value.kind,
    outcome: async () => (await executor.execute({ ...resume, stillAllowed: allowed })).value
  }
}

describe('Git-Aktionen im Workflow', () => {
  it('schreibt den neuen HEAD als Ausgabe head ins Laufjournal (architecture/129)', { timeout: 60000 }, async () => {
    const { git, outcome } = await commitRace()
    const value = await outcome()
    // Der Auslöser auf Git erkennt daran seinen eigenen Commit (triggers/cycles.ts).
    expect(value).toEqual({ kind: 'complete', outputs: { head: await git('rev-parse', 'HEAD') } })
  })
  it(
    'übernimmt beim letzten Indexwechsel nur den bestätigten Baum und lässt B vorgemerkt',
    { timeout: 60000 },
    async () => {
      const { git, parent, treeA, before, stage, submit } = await commitRace()
      before.mockImplementation(async (args) => {
        if (args.includes('commit') || args.includes('update-ref')) await stage('B')
      })
      expect(await submit()).toBe('complete')
      expect(await git('rev-parse', 'HEAD^{tree}')).toBe(treeA)
      expect(await git('rev-parse', 'HEAD^')).toBe(parent)
      expect(await git('show', '-s', '--format=%an <%ae>')).toBe('Test <test@example.invalid>')
      expect(await git('diff', '--cached', '--name-only')).toBe('B')
      expect(await submit()).toBe('reject')
      expect(await git('rev-list', '--count', 'HEAD')).toBe('2')
    }
  )
  it('bricht beim Indexwechsel vor write-tree ab und erhält beide Vormerkungen', { timeout: 60000 }, async () => {
    const { git, parent, before, stage, submit } = await commitRace()
    before.mockImplementation(async (args) => {
      if (args.includes('write-tree')) await stage('B')
    })
    expect(await submit()).toBe('reject')
    expect(await git('rev-parse', 'HEAD')).toBe(parent)
    expect(await git('diff', '--cached', '--name-only')).toBe('A\nB')
  })
  it(
    'überschreibt einen nach der Prüfung versetzten Branch auch bei gleicher Baum-ID nicht',
    { timeout: 60000 },
    async () => {
      const { git, parent, before, submit } = await commitRace()
      const other = await git('commit-tree', 'HEAD^{tree}', '-p', parent, '-m', 'Anderer Auftrag')
      before.mockImplementation(async (args) => {
        if (args.includes('update-ref')) await git('update-ref', 'refs/heads/test+lokal', other, parent)
      })
      expect(await submit()).toBe('unknown')
      expect(await git('rev-parse', 'HEAD')).toBe(other)
      expect(await submit()).toBe('reject')
      expect(await git('diff', '--cached', '--name-only')).toBe('A')
    }
  )
  it(
    'verweigert den Commit bei Signaturpflicht und nach Widerruf unmittelbar vor dem Referenzwechsel',
    { timeout: 60000 },
    async () => {
      const { git, parent, before, submit, allowed } = await commitRace()
      await git('config', 'commit.gpgsign', 'true')
      expect(await submit()).toBe('reject')
      expect(before.mock.calls.some(([args]) => args.includes('commit-tree'))).toBe(false)
      await git('config', '--unset', 'commit.gpgsign')
      before.mockImplementation(async (args) => {
        if (args.includes('commit-tree')) allowed.mockResolvedValue(false)
      })
      expect(await submit()).toBe('reject')
      expect(before.mock.calls.some(([args]) => args.includes('commit-tree'))).toBe(true)
      expect(before.mock.calls.some(([args]) => args.includes('update-ref'))).toBe(false)
      expect(await git('rev-parse', 'HEAD')).toBe(parent)
      expect(await git('diff', '--cached', '--name-only')).toBe('A')
    }
  )
  it('erbt die Isolation und bindet einen eigenen Worktree dauerhaft an den Lauf', async () => {
    const { prepareWorkspace, create, parts } = setup()
    const input = execution('merge:main')
    expect(await prepareWorkspace(input)).toEqual({ cwd: tree })
    expect(await createWorkflowGit(parts).prepareWorkspace(input)).toEqual({ cwd: tree })
    expect(create).toHaveBeenCalledOnce()
    input.run.definition.settings = { isolation: 'workspace' }
    expect(await prepareWorkspace(input)).toEqual({ cwd: root })
    const sub = { ...box, id: 'nested', kind: 'subprocess' as const, settings: { isolation: 'worktree' } }
    input.run.definition.nodes.push(sub)
    input.node.parentId = sub.id
    expect(workflowIsolation(input.run.definition, input.node)).toBe('worktree')
  })
  it('trennt parallele Listen und weigert sich, eine verschwundene Arbeitskopie neu anzulegen', async () => {
    const { prepareWorkspace, create, cli } = setup()
    const input = execution('merge:main')
    expect(await prepareWorkspace(input)).toEqual({ cwd: tree })
    create.mockResolvedValueOnce({ path: absolutePath('/tree-2'), branch: 'other' })
    cli.listWorktrees = async () => gitOutput('worktree /tree-2\nHEAD ' + hash + '\nbranch refs/heads/other\n\n')
    const other = { ...input, command: { ...input.command, itemId: 'zweig' } }
    expect(await prepareWorkspace(other)).toEqual({ cwd: '/tree-2' })
    expect(await prepareWorkspace(input)).toHaveProperty('reason')
    expect(create).toHaveBeenCalledTimes(2)
  })
  it.each(['commit:HEAD', 'merge:main', 'rebase:main'])(
    'verlangt für %s eine ausdrückliche Bestätigung desselben Stands',
    async (target) => {
      const { executor, cli } = setup()
      const input = execution(target)
      const answer = (await executor.execute(input)).value
      if (answer.kind !== 'ask') throw new Error('Rückfrage fehlt')
      expect(cli.calls.some((c) => ['workflowCommit', 'workflowMerge', 'workflowRebase'].includes(c.command))).toBe(
        false
      )
      const resume = {
        ...input,
        command: { ...input.command, kind: 'resume' as const, answer: 'confirm' },
        questionId: answer.questionId
      }
      expect((await executor.execute(resume)).value.kind).toBe('complete')
      cli.head = async () => gitOutput(tip)
      expect((await executor.execute(resume)).value.kind).toBe('reject')
    }
  )
  it('verweigert das Aufräumen mit offener Arbeit und löscht auch bei Abbruch nichts', async () => {
    const { status, executor, prepareWorkspace, remove } = setup()
    const input = execution('cleanup:worktree')
    await prepareWorkspace(execution('commit:HEAD'))
    const ask = (await executor.execute(input)).value
    if (ask.kind !== 'ask') throw new Error('Rückfrage fehlt')
    status.changes = 1
    expect(
      (
        await executor.execute({
          ...input,
          command: { ...input.command, kind: 'resume', answer: 'confirm' },
          questionId: ask.questionId
        })
      ).value.kind
    ).toBe('reject')
    expect(remove).not.toHaveBeenCalled()
    status.changes = 0
    expect(
      (
        await executor.execute({
          ...input,
          command: { ...input.command, kind: 'resume', answer: 'reject' },
          questionId: ask.questionId
        })
      ).value.kind
    ).toBe('reject')
    expect(remove).not.toHaveBeenCalled()
  })
  it('zeigt Konflikte und überlässt die Auflösung dem Menschen', async () => {
    const { executor, status } = setup()
    status.conflicts = 1
    const input = execution('merge:main')
    const answer = (await executor.execute(input)).value
    expect(answer).toMatchObject({ kind: 'ask' })
    expect((await executor.execute(execution('compare:main'))).value).toMatchObject({
      kind: 'complete',
      outputs: { conflicts: 1 }
    })
  })
  it('setzt nach geklärtem Merge-Konflikt ohne zweiten Merge fort', async () => {
    const { executor, cli, status } = setup()
    const input = execution('merge:main')
    const merge = vi.fn(async () => {
      status.conflicts = 1
      return gitOutput('', 1)
    })
    cli.workflowMerge = merge
    cli.isMerged = async () => gitOutput('')
    async function confirm(questionId: string) {
      return (
        await executor.execute({
          ...input,
          questionId,
          command: { ...input.command, kind: 'resume', answer: 'confirm' }
        })
      ).value
    }
    const first = (await executor.execute(input)).value
    if (first.kind !== 'ask') throw new Error('Bestätigung fehlt')
    const blocked = await confirm(first.questionId)
    if (blocked.kind !== 'ask') throw new Error('Konflikt fehlt')
    const again = await confirm(blocked.questionId)
    if (again.kind !== 'ask') throw new Error('Abgleich fehlt')
    status.conflicts = 0
    expect((await confirm(again.questionId)).kind).toBe('complete')
    expect(merge).toHaveBeenCalledOnce()
  })
  it('verweigert fremde Einstellungen, ungeprüfte Änderungen und verlorene Rechte', async () => {
    const { executor, cli, prepareWorkspace, create } = setup()
    const input = execution('commit:HEAD')
    expect(await prepareWorkspace({ ...input, stillAllowed: async () => false })).toHaveProperty('reason')
    expect(create).not.toHaveBeenCalled()
    cli.workflowSafe = async () => gitOutput('local\tcore.hookspath\n')
    expect(await prepareWorkspace(input)).toHaveProperty('reason')
    expect((await executor.execute(input)).value.kind).toBe('reject')
    expect(create).not.toHaveBeenCalled()
  })
  it('übergibt nur validierte Hashes als Ziele und keine freien Git-Argumente', async () => {
    const runGit = vi.fn(async () => gitOutput(''))
    const cli = gitCliOn({ runGit })
    expect(await cli.workflowMerge('/tree', '--help')).toEqual({ reason: 'refused' })
    expect(await cli.workflowRebase('/tree', 'main')).toEqual({ reason: 'refused' })
    expect(await cli.workflowTip('/tree', '-C')).toEqual({ reason: 'refused' })
    expect(runGit).not.toHaveBeenCalled()
    await cli.workflowMerge('/tree', tip)
    expect(runGit).toHaveBeenCalledWith(
      expect.arrayContaining(['merge', tip]),
      expect.objectContaining({ cwd: '/tree' })
    )
  })
})
