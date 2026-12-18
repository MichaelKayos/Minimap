import { execFile } from 'node:child_process'
import { statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, sep } from 'node:path'
import { promisify } from 'node:util'
import * as v from 'valibot'
import type { GitPublishRequest, GitPublishStatus, GitPublishOutcome } from '../../../shared/sessions/native-git'
import type { NativeReply } from '../../ports/native-agent-provider'

export type GitHubCall = (args: string[]) => Promise<unknown>
type Action = Extract<GitPublishRequest, { action: 'create' | 'feedback' }>
type Feedback = Extract<GitPublishOutcome, { action: 'feedback' }>
const failed = { reason: 'failed' } as const
const wrong = { reason: 'wrong-run' } as const
const denied = { reason: 'permission-required' } as const
const number = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const ref = v.object({ object: v.object({ sha: v.string() }) })
const pull = v.object({
  number,
  head: v.object({ ref: v.string(), sha: v.string(), repo: v.object({ full_name: v.string() }) }),
  base: v.object({ ref: v.string() })
})
const user = v.nullable(v.object({ login: v.string() }))
const reviews = v.array(v.object({ user, state: v.string(), body: v.nullable(v.string()) }))
const comments = v.array(v.object({ user, body: v.string(), path: v.optional(v.string()), line: v.nullish(number) }))
const checks = v.object({
  total_count: v.number(),
  check_runs: v.array(
    v.object({
      name: v.string(),
      status: v.string(),
      conclusion: v.nullable(v.string()),
      output: v.nullish(v.object({ summary: v.nullable(v.string()) }))
    })
  )
})
const statuses = v.object({
  total_count: v.number(),
  statuses: v.array(v.object({ context: v.string(), state: v.string(), description: v.nullable(v.string()) }))
})

// Nur feste Installationsorte. Das Projekt ist weder Suchpfad noch Arbeitsordner der CLI.
function executable() {
  const paths = ['/usr/local/bin/gh', '/opt/homebrew/bin/gh', '/usr/bin/gh']
  const programFiles = process.env['ProgramFiles']
  if (sep === '\\')
    return programFiles && /^[a-z]:\\/i.test(programFiles) ? join(programFiles, 'GitHub CLI', 'gh.exe') : undefined
  return paths.find((path) => statSync(path, { throwIfNoEntry: false })?.isFile())
}
function cliEnvironment() {
  const env: NodeJS.ProcessEnv = {
    GH_PROMPT_DISABLED: '1',
    GH_NO_UPDATE_NOTIFIER: '1',
    GH_NO_EXTENSION_UPDATE_NOTIFIER: '1',
    GH_ACCESSIBLE_PROMPTER: '0',
    GH_HOST: 'github.com'
  }
  for (const name of [
    'SystemRoot',
    'WINDIR',
    'HOME',
    'USERPROFILE',
    'APPDATA',
    'LOCALAPPDATA',
    'XDG_CONFIG_HOME',
    'GH_CONFIG_DIR',
    'LANG',
    'TMPDIR',
    'TEMP',
    'TMP',
    'DBUS_SESSION_BUS_ADDRESS',
    'XDG_RUNTIME_DIR'
  ])
    env[name] = process.env[name]

  return env
}

export const systemGh: GitHubCall = async (args) => {
  try {
    const path = executable()
    if (!path) return
    const env = cliEnvironment()
    const { stdout } = await promisify(execFile)(path, args, {
      cwd: homedir(),
      windowsHide: true,
      env,
      timeout: 25000,
      maxBuffer: 2 * 1024 * 1024,
      encoding: 'utf8'
    })
    if (args[0] === 'auth') return true
    const value: unknown = JSON.parse(stdout)
    return value
  } catch {
    return undefined
  }
}

function item(
  result: Feedback,
  kind: 'check' | 'review' | 'comment',
  heading: string,
  body: string | null | undefined,
  state?: string
) {
  const text = body ?? ''
  if (heading.length > 1024 || text.length > 4096) result.partial = true
  result.items.push({
    kind,
    ...(state ? { checkState: checkState(state) } : {}),
    heading: heading.slice(0, 1024).replaceAll('\0', ''),
    body: text.slice(0, 4096).replaceAll('\0', '')
  })
}
function checkState(state: string) {
  if (['failure', 'error', 'timed_out', 'cancelled', 'action_required', 'startup_failure', 'stale'].includes(state))
    return 'failed' as const
  return ['success', 'neutral', 'skipped'].includes(state) ? ('passed' as const) : ('pending' as const)
}
function collectChecks(result: Feedback, runs: unknown, legacy: unknown) {
  const modern = v.safeParse(checks, runs)
  if (modern.success) {
    if (modern.output.total_count > modern.output.check_runs.length) result.partial = true
    for (const job of modern.output.check_runs)
      item(
        result,
        'check',
        job.name + ' · ' + (job.conclusion ?? job.status),
        job.output?.summary,
        job.conclusion ?? job.status
      )
  } else result.partial = true
  const old = v.safeParse(statuses, legacy)
  if (old.success) {
    if (old.output.total_count > old.output.statuses.length) result.partial = true
    for (const job of old.output.statuses)
      item(result, 'check', job.context + ' · ' + job.state, job.description, job.state)
  } else result.partial = true
}
function collectReview(result: Feedback, data: unknown) {
  const parsed = v.safeParse(reviews, data)
  if (!parsed.success) {
    result.partial = true
    return
  }
  if (parsed.output.length === 50) result.partial = true
  for (const row of parsed.output)
    item(result, 'review', [row.user?.login, row.state].filter(Boolean).join(' · '), row.body)
}
function collectComments(result: Feedback, data: unknown) {
  const parsed = v.safeParse(comments, data)
  if (!parsed.success) {
    result.partial = true
    return
  }
  if (parsed.output.length === 50) result.partial = true
  for (const row of parsed.output) {
    const line = row.line ? ':' + row.line : ''
    item(result, 'comment', [row.user?.login, row.path && row.path + line].filter(Boolean).join(' · '), row.body)
  }
}
type Api = (route: string, ...args: string[]) => Promise<unknown>
async function feedback(api: Api, state: GitPublishStatus, repository: string): Promise<NativeReply<Feedback>> {
  const head = repository.split('/')[0] + ':' + state.branch
  if (!state.base) return { reason: 'missing' }
  const open = v.safeParse(
    v.array(pull),
    await api('pulls?state=open&head=' + encodeURIComponent(head) + '&base=' + encodeURIComponent(state.base))
  )
  if (!open.success) return failed
  const sameBase = open.output.filter((row) => row.base.ref === state.base)
  if (!sameBase.length) return { reason: 'missing' }
  const pr = sameBase.find((row) => matches(row, state, repository))
  if (!pr) return wrong
  const result: Feedback = { action: 'feedback', number: pr.number, items: [], partial: false }
  const commit = 'commits/' + pr.head.sha
  const [runs, legacy, reviewsData, threads, issue] = await Promise.all([
    api(commit + '/check-runs?per_page=50'),
    api(commit + '/status?per_page=50'),
    api('pulls/' + pr.number + '/reviews?per_page=50'),
    api('pulls/' + pr.number + '/comments?per_page=50'),
    api('issues/' + pr.number + '/comments?per_page=50')
  ])
  collectChecks(result, runs, legacy)
  collectReview(result, reviewsData)
  collectComments(result, threads)
  collectComments(result, issue)
  return { value: result }
}
function matches(pr: v.InferOutput<typeof pull>, state: GitPublishStatus, repository: string) {
  return (
    pr.head.ref === state.branch &&
    pr.head.sha === state.head &&
    pr.head.repo.full_name.toLowerCase() === repository.toLowerCase()
  )
}
export async function githubAction(
  gh: GitHubCall,
  state: GitPublishStatus,
  input: Action,
  baseHash?: string,
  allowed = () => true
): Promise<NativeReply<GitPublishOutcome>> {
  const repository = state.repository
  if (!repository) return { reason: 'unsupported' }
  if ((await gh(['auth', 'status', '--hostname', 'github.com', '--active'])) !== true) return { reason: 'signed-out' }
  const api: Api = async (route, ...args) =>
    allowed() ? gh(['api', '--hostname', 'github.com', 'repos/' + repository + '/' + route, ...args]) : undefined
  if (input.base !== state.base) return { reason: 'invalid-input' }
  if (input.action === 'feedback') {
    const result = await feedback(api, state, repository)
    return allowed() ? result : denied
  }
  return create(api, state, input, repository, baseHash, allowed)
}
async function create(
  api: Api,
  state: GitPublishStatus,
  input: Extract<Action, { action: 'create' }>,
  repository: string,
  baseHash: string | undefined,
  allowed: () => boolean
): Promise<NativeReply<GitPublishOutcome>> {
  if (!state.base || state.base === state.branch || !baseHash) return { reason: 'invalid-input' }
  const [headValue, baseValue] = await Promise.all([
    api('git/ref/heads/' + state.branch),
    api('git/ref/heads/' + state.base)
  ])
  if (!allowed()) return denied
  const branch = v.safeParse(ref, headValue)
  const base = v.safeParse(ref, baseValue)
  if (!branch.success || branch.output.object.sha !== state.head) return wrong
  if (!base.success || base.output.object.sha !== baseHash) return { reason: 'invalid-input' }
  const reply = await api(
    'pulls',
    '-X',
    'POST',
    '-f',
    'base=' + state.base,
    '-f',
    'head=' + state.branch,
    '-f',
    'title=' + input.title,
    '-f',
    'body=' + input.body
  )
  const created = v.safeParse(pull, reply)
  if (!created.success || !matches(created.output, state, repository) || created.output.base.ref !== state.base)
    return { reason: 'unclear' }
  return { value: { action: 'create', number: created.output.number } }
}
