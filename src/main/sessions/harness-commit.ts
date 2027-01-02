/** Ein Turn mit dem vorgemerkten Diff. Ins Register gelangen nur Ort, Anbieter, Herkunft und Zustand. */
import type { AbsolutePath } from '../../shared/brands'
import type { StartRefusal } from '../../shared/cli-calls/types'
import {
  cleanSuggestedMessage,
  MAX_SUGGEST_OUTPUT_CHARS,
  SUGGEST_TIMEOUT_MS,
  type CommitSuggestOutcome,
  type CommitSuggestReason
} from '../../shared/git/commit-suggest'
import type { TurnStop } from '../../shared/sessions/provider-policy'
import type { SessionEndReason } from '../../shared/sessions/session-record'
import type { AgentCliResult, CliCalls } from '../ports/agent-cli'
import type { CommitTurns } from '../ports/commit-turn'
import type { UnattendedAccount } from '../ports/unattended-account'
import type { RunService } from './session-service'
import { singleRun } from './single-run'

type Calls = Pick<CliCalls, 'pipes' | 'start' | 'forAccount'>
type StartReason = Extract<AgentCliResult, { reason: string }>['reason'] | StartRefusal
const fail = (reason: CommitSuggestReason): CommitSuggestOutcome => ({ ok: false, reason })

function refusal(reason: StartReason): CommitSuggestOutcome {
  if (reason === 'not-installed' || reason === 'unsupported' || reason === 'program-missing')
    return fail('claude-missing')
  if (reason === 'program-incompatible' || reason === 'account-off' || reason === 'project-unknown') return fail(reason)
  if (reason === 'canceled') return fail('cancelled')
  return fail(reason === 'timeout' ? 'timeout' : 'failed')
}

async function propose(
  calls: Calls,
  cwd: AbsolutePath,
  prompt: string,
  signal: AbortSignal,
  deadline: number,
  stop: () => TurnStop | 'cancelled' | undefined
): Promise<CommitSuggestOutcome> {
  let blocked: ReturnType<typeof stop>
  const beforeInput = async () => {
    blocked = stop()
    return !blocked
  }
  let collected = ''
  const input = { kind: 'stdin-text', value: prompt } as const
  const result = await calls.start(
    'claude.commit-suggestion',
    { values: {}, input },
    { cwd, deadline, signal, beforeInput },
    (chunk) => {
      if (collected.length < MAX_SUGGEST_OUTPUT_CHARS)
        collected += chunk.slice(0, MAX_SUGGEST_OUTPUT_CHARS - collected.length)
    }
  )
  if (blocked) return fail(blocked)
  if ('reason' in result) return refusal(result.reason)
  if (signal.aborted) return fail('cancelled')
  if (result.exitCode !== 0) return fail('failed')
  const message = cleanSuggestedMessage(collected)
  return message ? { ok: true, message } : fail('empty')
}

export function commitTurns(
  book: RunService | undefined,
  service: Calls,
  accounts: Pick<UnattendedAccount, 'of' | 'stopIn'>,
  turnStop: (root: string, instanceId: string, cwd?: string) => TurnStop | undefined,
  { now = Date.now, timeoutMs = SUGGEST_TIMEOUT_MS }: { now?: () => number; timeoutMs?: number } = {}
): CommitTurns {
  return (folder) => {
    const account = accounts.of(folder)
    if (!account) return
    const off = accounts.stopIn(folder, account) ?? turnStop(folder, account)
    if (off) return { reason: off }
    const calls = service.forAccount?.(account) ?? service
    if (!calls.pipes) return
    return async (cwd, prompt, signal) => {
      const finish = singleRun(book, 'commit', account, cwd, undefined, folder)
      if (typeof finish !== 'function') return fail('failed')
      let end: SessionEndReason = 'failed'
      try {
        const stop = (): TurnStop | 'cancelled' | undefined =>
          signal.aborted ? 'cancelled' : (accounts.stopIn(folder, account, cwd) ?? turnStop(folder, account, cwd))
        const stopped = stop()
        if (stopped) return fail(stopped)
        const reply = await propose(calls, cwd, prompt, signal, now() + timeoutMs, stop)
        if (reply.ok) end = 'exited'
        else if (reply.reason === 'cancelled') end = 'stopped'
        return reply
      } finally {
        finish(signal.aborted ? 'stopped' : end)
      }
    }
  }
}
