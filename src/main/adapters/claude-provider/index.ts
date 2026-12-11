import * as v from 'valibot'
import type { ProviderAuthStatus } from '../../../shared/agent-provider'
import { failureOf } from '../../../shared/failure'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { attachCommand } from '../claude-cli'
import type { AgentProvider, AgentSessions, SessionResult } from '../../ports/agent-provider'
import type { ClaudeCli, ClaudeProcess } from '../../ports/claude-cli'
import type { ClaudeData } from '../../ports/claude-data'
import { createInboxBackground } from './inbox-background'
import { claudePrintAuth, claudeTurns } from './turns'
import type { ClaudeTurnSettings } from './turn-settings'
export { claudeTurnSettings } from './turn-settings'

const authSchema = v.object({ loggedIn: v.boolean(), authMethod: v.optional(v.string()) })

async function authStatus(platform: Pick<ClaudeProcess, 'runClaude'>): Promise<ProviderAuthStatus> {
  const status = await fromSession(() => platform.runClaude(['auth', 'status', '--json']))
  if (!status.ok) return 'unavailable'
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

async function printAuthStatus(
  print: NonNullable<ClaudeProcess['printClaude']>,
  settings?: ClaudeTurnSettings
): Promise<ProviderAuthStatus> {
  if (settings && !(await settings.available().catch(() => false))) return 'unavailable'
  const state = await claudePrintAuth(print, {
    stdin: '',
    deadline: Date.now() + 10_000,
    signal: new AbortController().signal
  })
  return printAuthStates[state] ?? 'unknown'
}

async function fromSession<T>(run: () => Promise<T>): Promise<SessionResult<T>> {
  try {
    return { ok: true, value: await run() }
  } catch (error) {
    return { ok: false, failure: failureOf(error) }
  }
}

export function claudeProvider(
  platform: ClaudeProcess,
  cli: ClaudeCli,
  data: ClaudeData,
  turnSettings?: ClaudeTurnSettings
): AgentProvider & { sessions: AgentSessions } {
  const {
    listSessions,
    settingsVariables: _settingsVariables,
    bypassDisclaimerAccepted: _bypassDisclaimerAccepted,
    claudeDefaults: _claudeDefaults,
    ...metadata
  } = data
  const print = platform.printClaude?.bind(platform)
  return {
    id: 'claude',
    authStatus: () => (print ? printAuthStatus(print, turnSettings) : authStatus(platform)),
    ...(print && turnSettings ? { turns: claudeTurns(print, turnSettings) } : {}),
    sessions: {
      ...(print && turnSettings ? { inboxBackground: createInboxBackground(print, turnSettings) } : {}),
      listAgents: (options) => fromSession(() => cli.listAgents(options)),
      startInBackground: (...args) => fromSession(() => cli.startInBackground(...args)),
      resumeInBackground: (...args) => fromSession(() => cli.resumeInBackground(...args)),
      attach(attachId) {
        try {
          return { ok: true, value: attachCommand(platform, attachId) }
        } catch (error) {
          return { ok: false, failure: failureOf(error) }
        }
      },
      stop: (attachId) => fromSession(() => cli.stop(attachId)),
      remove: (attachId) => fromSession(() => cli.remove(attachId)),
      listSessions: () => fromSession(listSessions),
      historyOf: (index, sessionId) => fromSession(() => index.historyOf(sessionId)),
      probes: {
        probeList: () => cli.probeList(),
        probeAttach: () => cli.probeAttach(),
        version: () => cli.version()
      },
      metadata
    }
  }
}
