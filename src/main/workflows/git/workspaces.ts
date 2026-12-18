import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { parseWorktreeList } from '../../../shared/git/worktree-output'
import { uncommittedOf } from '../../../shared/git/worktree-details'
import { taskEffect } from '../../../shared/workflows/effects'
import { gitAction, workflowIsolation } from '../../../shared/workflows/git'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { GitCli, GitRun } from '../../ports/git-cli'
import type { PrepareWorkspace } from '../executor'

type Context = Parameters<PrepareWorkspace>[0]
export interface Sources {
  cli: GitCli
  data: Pick<AppData, 'readChecked' | 'update'>
  hash: (text: string) => string
  create: (
    root: AbsolutePath,
    base: string,
    short: string,
    signal?: AbortSignal
  ) => Promise<{ path: string; branch: string } | undefined>
  real: (path: string) => Promise<string | undefined>
  remove: (root: AbsolutePath, folder: AbsolutePath) => Promise<boolean>
}
const unavailable = { reason: 'unavailable' } as const
const changed = { reason: 'changed' } as const
const pathSchema = v.pipe(v.string(), v.nonEmpty(), v.brand('AbsolutePath'))
const checkout = v.object({ path: pathSchema, branch: v.pipe(v.string(), v.nonEmpty()) })
type Checkout = v.InferOutput<typeof checkout>
const schema = v.optional(v.object({ slots: v.record(v.string(), v.nullable(checkout)) }), { slots: {} })
const file = APP_FILES.workflowWorkspaces

function read(data: Sources['data']) {
  const value = data.readChecked(file)
  if (!value.ok) return undefined
  const parsed = v.safeParse(schema, value.value)
  return parsed.success ? parsed.output.slots : undefined
}

/** Vor dem Anlegen reservieren. Eine abgebrochene Anlage bleibt bis zur Klärung gesperrt. */
function save(data: Sources['data'], key: string, value: Checkout | null) {
  let written = false
  data.update(file, (raw) => {
    const result = v.safeParse(schema, raw)
    if (!result.success) return undefined
    const { slots } = result.output
    if (slots[key] !== (value === null ? undefined : null)) return undefined
    written = true
    return { slots: { ...slots, [key]: value } }
  })
  return written
}

function output(run: GitRun) {
  return !('reason' in run) && run.exitCode === 0 ? run.stdout : undefined
}

export function text(run: GitRun) {
  return output(run)?.trim()
}
export async function safe(cli: GitCli, repo: string) {
  const result = await cli.workflowSafe(repo)
  return !('reason' in result) && result.exitCode === 1 && !result.stdout
}

function scope({ command, run }: Context) {
  const state = run.checkpoints.at(-1)?.state
  const pending = state?.pending.find((p) => p.invocationId === command.invocationId)
  const token = state?.tokens.find((t) => t.id === pending?.tokenId)
  if (!token) return undefined
  const key = token.forks.map((f) => [f.id, f.branch ?? token.id])
  if (command.itemId) key.push([token.id, command.itemId])
  return key
}

function needsFolder(input: Context) {
  const effect = taskEffect(input.run.definition, input.node)
  if ('reason' in effect) return false
  if (effect.right === 'git')
    return effect.level === 'full' || ['compare', 'resolve'].includes(gitAction(input.node)?.operation ?? '')
  if (effect.right === 'script' || effect.right === 'command') return effect.level === 'full'
  return ['prompt', 'file', 'ticket'].includes(effect.right) && effect.level !== 'read-only'
}

async function verified(parts: Sources, root: AbsolutePath, entry: Checkout) {
  const listed = text(await parts.cli.listWorktrees(root))
  const rows = listed && parseWorktreeList(listed)
  if (!rows) return false
  const found = rows.find((item) => item.branch === entry.branch && !item.prunable && !item.bare)
  if (!found || entry.path === root) return false
  return (await parts.real(found.path)) === entry.path && (await parts.real(entry.path)) === entry.path
}

export function workspaces(parts: Sources) {
  const { data, cli } = parts
  const slot = (input: Context) => parts.hash(JSON.stringify([input.environment, input.run.runId, scope(input)]))
  async function owned(input: Context, cwd: AbsolutePath) {
    const found = read(data)?.[slot(input)]
    return !!found && found.path === cwd && verified(parts, input.environment, found)
  }

  async function allocate(input: Context, key: string) {
    const root = input.environment
    const base = input.run.review?.head ?? text(await cli.head(root))
    if (!base || !/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(base)) return unavailable
    if (input.signal?.aborted || (input.stillAllowed && !(await input.stillAllowed()))) return changed
    if (!save(data, key, null)) return changed
    const made = await parts.create(root, base, key.slice(0, 10), input.signal)
    if (!made) return unavailable
    const real = await parts.real(made.path)
    const parsed = v.safeParse(checkout, { path: real, branch: made.branch })
    if (!parsed.success || !(await verified(parts, root, parsed.output))) return changed
    return save(data, key, parsed.output) ? { cwd: parsed.output.path } : changed
  }

  async function isolated(input: Context) {
    const { environment, node } = input
    const action = gitAction(node)
    if (!(await safe(cli, environment))) return unavailable
    const key = slot(input)
    const slots = read(data)
    if (!slots || slots[key] === null) return unavailable
    const entry = slots[key]
    if (entry) return (await verified(parts, environment, entry)) ? { cwd: entry.path } : changed
    if (action?.operation === 'cleanup') return changed
    if (action?.operation === 'compare' || action?.operation === 'resolve') return { cwd: environment }
    return await allocate(input, key)
  }

  async function cleanRevision(environment: AbsolutePath, head: string) {
    const status = output(await cli.status(environment))
    if (status === undefined) return false
    const current = uncommittedOf(status)
    return current?.head === head && !current.files.length
  }

  const prepareWorkspace: PrepareWorkspace = async (input) => {
    const { environment, run, node } = input
    if (!needsFolder(input)) return { cwd: environment }
    const branch = scope(input)
    if (!branch) return changed
    const action = gitAction(node)
    if (!branch.length && workflowIsolation(run.definition, node) === 'workspace') {
      if (run.review && !(await cleanRevision(environment, run.review.head))) return changed
      return action?.operation === 'cleanup' ? changed : { cwd: environment }
    }
    try {
      return await isolated(input)
    } catch {
      return unavailable
    }
  }
  return { owned, prepareWorkspace }
}
