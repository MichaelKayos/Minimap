import type { ProviderAuthStatus } from '../../../shared/agent-provider'
import { CLAUDE_AUTH_STATUS } from '../../../shared/cli-calls/claude-runs'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { CliCalls } from '../../ports/agent-cli'
import { claudeLogin, type ClaudeLogin } from '../../../shared/claude/login'
import { probeLogin } from '../claude-native/access'
import { fromSession } from '../session-read'
import type { ClaudeTurnSettings } from './turn-settings'

const shown = ({ state }: ClaudeLogin): ProviderAuthStatus => (state === 'invalid' ? 'unknown' : state)

/** Ohne Pipes: `claude auth status --json` mit der Umgebung der Plattform (`claude.sessions`). */
async function authStatus(calls: Pick<CliCalls, 'run'>): Promise<ProviderAuthStatus> {
  const status = await fromSession(() => calls.run('claude.sessions', { values: CLAUDE_AUTH_STATUS }))
  if (!status.ok || 'reason' in status.value) return 'unavailable'
  return shown(claudeLogin(parsedJson(status.value.stdout), status.value.exitCode))
}

/** Nur eine Anzeige, in der Umgebung der Turns: Sie bindet kein Konto (`admit`), das tut erst ein Start. */
export async function claudeAuthStatus(calls: CliCalls, settings?: ClaudeTurnSettings): Promise<ProviderAuthStatus> {
  if (!calls.pipes) return authStatus(calls)
  if (settings && !(await settings.available().catch(() => false))) return 'unavailable'
  const read = await probeLogin(calls, { deadline: Date.now() + 10_000, signal: new AbortController().signal })
  if ('login' in read) return shown(read.login)
  return read.reason === 'not-installed' || read.reason === 'unsupported' ? 'unavailable' : 'unknown'
}
