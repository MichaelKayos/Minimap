import * as v from 'valibot'
import { stripVTControlCharacters } from 'node:util'
import { maskText } from '../../../shared/util/mask-secrets'
import { workflowRequest, workflowRun, type WorkflowRequest, type WorkflowReport } from '../../../shared/pr-actions'
import type { PrReply } from '../../ports/pull-request-git'
import type { GitHubCall } from './command'
import { api, loginOf, readPull } from './pr-remote'
const list = v.object({ workflow_runs: v.array(workflowRun), total_count: v.number() })
const limit = 64000
type Command = Exclude<WorkflowRequest, { op: 'list' }>
async function logs(gh: GitHubCall, input: Command): Promise<PrReply<WorkflowReport>> {
  const raw = await gh([
    'run',
    'view',
    String(input.run),
    '--repo',
    'github.com/' + input.repository,
    '--attempt',
    String(input.attempt),
    '--log-failed'
  ])
  if (typeof raw !== 'string') return { reason: 'unavailable' }
  const clean = maskText(stripVTControlCharacters(raw))
  return { value: { kind: 'logs', text: clean.slice(-limit), truncated: clean.length > limit } }
}
async function runCommand(gh: GitHubCall, root: string, input: Command): Promise<PrReply<WorkflowReport>> {
  const path = root + '/' + input.run
  const parsed = v.safeParse(workflowRun, await api(gh, path))
  if (!parsed.success) return { reason: 'unavailable' }
  const run = parsed.output
  if (run.id !== input.run || run.head_sha !== input.head || run.run_attempt !== input.attempt)
    return { reason: 'stale' }
  if (run.status !== 'completed') return { reason: 'busy' }
  if (input.op === 'logs') return logs(gh, input)
  if (input.op === 'failed' && run.conclusion !== 'failure') return { reason: 'invalid' }
  const route = input.op === 'failed' ? '/rerun-failed-jobs' : '/rerun'
  const ok = await api(gh, path + route, '--method', 'POST', '--silent')
  return ok === true ? { value: { kind: 'queued' } } : { reason: 'unavailable' }
}
/** Jeder Abruf und jede Wiederholung bindet Konto, PR-Kopf und Repository erneut. */
export async function workflows(
  gh: GitHubCall,
  repository: string,
  input: WorkflowRequest
): Promise<PrReply<WorkflowReport>> {
  if (!v.is(workflowRequest, input) || input.repository !== repository || (await loginOf(gh)) !== input.login)
    return { reason: 'forbidden' }
  const pr = await readPull(gh, repository, input.number)
  if (!pr || pr.head.sha !== input.head) return { reason: 'stale' }
  const path = 'repos/' + repository + '/actions/runs'
  if (input.op !== 'list') return runCommand(gh, path, input)
  const result = v.safeParse(list, await api(gh, path + '?head_sha=' + input.head + '&per_page=100'))
  if (!result.success) return { reason: 'unavailable' }
  const runs = result.output.workflow_runs.filter((run) => run.head_sha === input.head)
  return { value: { kind: 'runs', runs, more: result.output.total_count > runs.length } }
}
