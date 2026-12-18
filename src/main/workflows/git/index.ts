import type { AbsolutePath } from '../../../shared/brands'
import type { CheckoutStatus } from '../../../shared/git/checkout-status'
import { changedFilesOf } from '../../../shared/git/worktree-details'
import { taskEffect } from '../../../shared/workflows/effects'
import { gitAction, gitQuestion, type GitAction, type GitQuestion } from '../../../shared/workflows/git'
import type { WorkflowExecution, WorkflowExecutor, WorkflowOutcome } from '../executor'
import { safe, text, workspaces, type Sources } from './workspaces'

interface Parts extends Sources {
  status: (folder: AbsolutePath) => Promise<CheckoutStatus | null>
}
const refused = { kind: 'reject' } as const
const uncertain = { kind: 'unknown' } as const
const confirmation = (question: GitQuestion): WorkflowOutcome => ({ kind: 'ask', questionId: JSON.stringify(question) })
const commitHash = /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/

async function inspect(parts: Parts, input: WorkflowExecution, action: GitAction): Promise<GitQuestion | undefined> {
  const { cli } = parts
  const folder = input.cwd
  if (!folder || !(await safe(cli, folder))) return undefined
  const status = await parts.status(folder)
  const head = text(await cli.head(folder))
  const branch = text(await cli.currentBranch(folder))
  if (!status || !branch || !head || !commitHash.test(head)) return undefined
  const tip = ['commit', 'resolve', 'cleanup'].includes(action.operation)
    ? head
    : text(await cli.workflowTip(folder, action.branch))
  if (!tip || !commitHash.test(tip)) return undefined
  const index = text(await cli.workflowIndex(folder, head))
  if (index === undefined || (!index && action.operation === 'commit')) return undefined
  return {
    kind: 'workflow-git',
    nodeId: input.node.id,
    operation: action.operation,
    target: action.target,
    folder,
    branch,
    head,
    tip,
    changes: status.changes,
    conflicts: status.conflicts,
    active: status.operation,
    stamp: parts.hash(index),
    message: action.message,
    blocked: status.conflicts > 0 || status.operation !== null
  }
}

function complete(q: GitQuestion): Extract<WorkflowOutcome, { kind: 'complete' }> {
  return {
    kind: 'complete',
    outputs: { head: q.head, branch: q.branch, changes: q.changes, conflicts: q.conflicts, target: q.tip }
  }
}

async function integrate(parts: Parts, folder: AbsolutePath, q: GitQuestion): Promise<WorkflowOutcome> {
  const { cli } = parts
  const result =
    q.operation === 'merge' ? await cli.workflowMerge(folder, q.tip) : await cli.workflowRebase(folder, q.tip)
  if ('reason' in result) return uncertain
  if (result.exitCode === 0) return { kind: 'complete' }
  const now = await parts.status(folder)
  if (!now?.conflicts) return uncertain
  // Die Integration lief bereits. Nach der manuellen Klärung wird nur ihr Ergebnis geprüft.
  return confirmation({ ...q, active: now.operation, conflicts: now.conflicts, blocked: true, started: true })
}

async function apply(parts: Parts, input: WorkflowExecution, q: GitQuestion): Promise<WorkflowOutcome> {
  const folder = input.cwd
  if (!folder || input.signal?.aborted) return refused
  if (input.stillAllowed && !(await input.stillAllowed())) return refused
  const action = gitAction(input.node)
  if (!action || JSON.stringify(await inspect(parts, input, action)) !== JSON.stringify(q) || input.signal?.aborted)
    return refused
  return change(parts, input, folder, q)
}

async function change(
  parts: Parts,
  input: WorkflowExecution,
  folder: AbsolutePath,
  q: GitQuestion
): Promise<WorkflowOutcome> {
  const { environment } = input
  switch (q.operation) {
    case 'cleanup':
      return (await parts.remove(environment, folder)) ? { kind: 'complete' } : uncertain
    case 'commit': {
      if (!q.message) return refused
      const allowed = async () => (!input.stillAllowed || (await input.stillAllowed())) && !input.signal?.aborted
      const result = await parts.cli.workflowCommit(
        folder,
        q.message,
        { branch: q.branch, head: q.head, stamp: q.stamp },
        allowed
      )
      if ('reason' in result && result.reason === 'refused') return refused
      return text(result) !== undefined ? { kind: 'complete' } : uncertain
    }

    case 'merge':
    case 'rebase': {
      return integrate(parts, folder, q)
    }
    case 'compare':
    case 'resolve':
      return refused
  }
}

async function approve(parts: Parts, input: WorkflowExecution, q: GitQuestion): Promise<WorkflowOutcome> {
  const { command, questionId } = input
  if (command.kind === 'execute') return confirmation(q)
  const prior = gitQuestion(questionId)
  if (
    command.answer !== 'confirm' ||
    !prior ||
    prior.nodeId !== q.nodeId ||
    prior.folder !== q.folder ||
    prior.target !== q.target
  )
    return refused
  if (prior.started) {
    if (q.blocked || q.changes || prior.tip !== q.tip) return uncertain
    const merged = await parts.cli.isMerged(q.folder, prior.tip, q.head)
    return text(merged) !== undefined ? complete(q) : uncertain
  }
  if (prior.blocked) return confirmation(q)
  if (JSON.stringify(q) !== questionId) return refused
  return apply(parts, input, q)
}

function authorized(input: WorkflowExecution, action: GitAction) {
  const effect = taskEffect(input.run.definition, input.node)
  if ('reason' in effect || effect.right !== 'git' || effect.target !== action.target) return false
  const rule = input.node.settings?.['completion']
  if (rule !== 'result' && !(Array.isArray(rule) && rule.length === 1 && rule[0] === 'result')) return false
  return ['compare', 'resolve'].includes(action.operation) || effect.level === 'full'
}

export function createWorkflowGit(parts: Parts) {
  const { prepareWorkspace, owned } = workspaces(parts)

  async function execute(input: WorkflowExecution): Promise<WorkflowOutcome> {
    const action = gitAction(input.node)
    if (!action || !authorized(input, action)) return refused
    const q = await inspect(parts, input, action)
    if (!q || !input.cwd) return refused
    if (action.operation === 'compare') {
      const diff = changedFilesOf(await parts.cli.changedFiles(q.folder, q.tip, q.head))
      return diff ? { kind: 'complete', outputs: { ...complete(q).outputs, files: diff.length } } : { kind: 'fail' }
    }
    if (input.command.kind === 'resume' && input.command.answer !== 'confirm') return refused
    if (q.blocked) {
      const previous = gitQuestion(input.questionId)
      return confirmation(previous?.started ? { ...previous, conflicts: q.conflicts, active: q.active } : q)
    }
    if (action.operation === 'resolve') return complete(q)
    return verifyChange(input, q, input.cwd)
  }
  async function verifyChange(
    input: WorkflowExecution,
    q: GitQuestion,
    folder: AbsolutePath
  ): Promise<WorkflowOutcome> {
    if (q.operation !== 'commit' && q.changes > 0) return refused
    if (q.operation === 'cleanup') {
      if (!(await owned(input, folder)) || text(await parts.cli.listIgnored(q.folder)) !== '') return refused
    }
    return approve(parts, input, q)
  }
  const executor: WorkflowExecutor = {
    available: (node) => !!gitAction(node),
    execute: async (input) => ({ value: await execute(input) })
  }
  return { executor, prepareWorkspace }
}
