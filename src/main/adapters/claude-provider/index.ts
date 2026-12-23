import * as v from 'valibot'
import type { ProviderAuthStatus } from '../../../shared/agent-provider'
import { failureOf } from '../../../shared/failure'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { attachCommand } from '../claude-cli'
import { fromSession, sessionReadSupport } from '../turn-stream'
import type { AgentProvider, AgentSessions } from '../../ports/agent-provider'
import type { ClaudeCli } from '../../ports/claude-cli'
import type { CliCalls } from '../../ports/agent-cli'
import { CLAUDE_AUTH_STATUS } from '../../../shared/cli-calls/claude-runs'
import type { ClaudeData } from '../../ports/claude-data'
import { createBackgroundTurns } from './background-turns'
import { claudePrintAuth, claudeTurns } from './turns'
import type { ClaudeTurnSettings } from './turn-settings'
import type { PromptText } from '../../../shared/prompts/compose'
export { claudeTurnSettings } from './turn-settings'

const authSchema = v.object({ loggedIn: v.boolean(), authMethod: v.optional(v.string()) })

/** Ohne Pipes: `claude auth status --json` mit der Umgebung der Plattform (`claude.sessions`). */
async function authStatus(calls: Pick<CliCalls, 'run'>): Promise<ProviderAuthStatus> {
  const status = await fromSession(() => calls.run('claude.sessions', { values: CLAUDE_AUTH_STATUS }))
  if (!status.ok || 'reason' in status.value) return 'unavailable'
  const result = status.value
  const read = v.safeParse(authSchema, parsedJson(result.stdout))
  if (!read.success) return 'unknown'
  if (!read.output.loggedIn) return 'signed-out'
  // Nur die eigene Anmeldung zählt. Andere von der CLI gemeldete Methoden bleiben gesperrt.
  return result.exitCode === 0 && read.output.authMethod === 'claude.ai' ? 'signed-in' : 'unknown'
}

const printAuthStates: Partial<Record<Awaited<ReturnType<typeof claudePrintAuth>>, ProviderAuthStatus>> = {
  'signed-in': 'signed-in',
  'signed-out': 'signed-out',
  'not-installed': 'unavailable',
  unsupported: 'unavailable'
}

async function printAuthStatus(calls: CliCalls, settings?: ClaudeTurnSettings): Promise<ProviderAuthStatus> {
  if (settings && !(await settings.available().catch(() => false))) return 'unavailable'
  const state = await claudePrintAuth(calls, {
    deadline: Date.now() + 10_000,
    signal: new AbortController().signal
  })
  return printAuthStates[state] ?? 'unknown'
}

export function claudeProvider(
  calls: CliCalls,
  cli: ClaudeCli,
  data: ClaudeData,
  turnSettings?: ClaudeTurnSettings,
  promptText?: PromptText
): AgentProvider & { sessions: AgentSessions } {
  const {
    listSessions,
    settingsVariables: _settingsVariables,
    bypassDisclaimerAccepted: _bypassDisclaimerAccepted,
    claudeDefaults: _claudeDefaults,
    ...metadata
  } = data
  const print = calls.pipes
  return {
    id: 'claude',
    authStatus: () => (print ? printAuthStatus(calls, turnSettings) : authStatus(calls)),
    ...(print && turnSettings ? { turns: claudeTurns(calls, turnSettings, promptText) } : {}),
    sessions: {
      ...(print && turnSettings ? { backgroundTurns: createBackgroundTurns(calls, turnSettings) } : {}),
      listAgents: (options) => fromSession(() => cli.listAgents(options)),
      startInBackground: (...args) => cli.startInBackground(...args),
      resumeInBackground: (...args) => cli.resumeInBackground(...args),
      attach(attachId, cwd) {
        try {
          return { ok: true, value: attachCommand(calls, attachId, cwd) }
        } catch (error) {
          return { ok: false, failure: failureOf(error) }
        }
      },
      stop: (attachId) => fromSession(() => cli.stop(attachId)),
      remove: (attachId) => fromSession(() => cli.remove(attachId)),
      ...sessionReadSupport(listSessions, cli, metadata)
    }
  }
}
