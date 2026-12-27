import { refusalFailure } from '../../../shared/cli-calls/refusal'
import { fromSession, sessionReadSupport } from '../session-read'
import type { AgentProvider, AgentSessions } from '../../ports/agent-provider'
import type { ClaudeCli } from '../../ports/claude-cli'
import type { CliCalls } from '../../ports/agent-cli'
import type { ClaudeData } from '../../ports/claude-data'
import { createBackgroundTurns } from './background-turns'
import { claudeAuthStatus } from './auth'
import { claudeTurns } from './turns'
import type { ClaudeTurnSettings } from './turn-settings'
import type { PromptTextOf } from '../../../shared/prompts/text-of'
export { claudeTurnSettings } from './turn-settings'

export function claudeProvider(
  calls: CliCalls,
  cli: ClaudeCli,
  data: ClaudeData,
  turnSettings?: ClaudeTurnSettings,
  promptText?: PromptTextOf,
  /** Die Instanz (mehrere-konten/04); `calls`, `cli`, `data` und `turnSettings` gehören zu ihrem Konto. */
  id = 'claude'
): AgentProvider & { sessions: AgentSessions } {
  const {
    listSessions,
    settingsVariables: _settingsVariables,
    bypassDisclaimerAccepted: _bypassDisclaimerAccepted,
    claudeDefaults,
    ...metadata
  } = data
  const print = calls.pipes
  return {
    id,
    authStatus: () => claudeAuthStatus(calls, turnSettings),
    ...(print && turnSettings ? { turns: claudeTurns(calls, turnSettings, promptText) } : {}),
    sessions: {
      ...(print && turnSettings ? { backgroundTurns: createBackgroundTurns(calls, turnSettings, claudeDefaults) } : {}),
      listAgents: (options) => fromSession(() => cli.listAgents(options)),
      ...(cli.checkStart && { checkStart: cli.checkStart }),
      startInBackground: (...args) => cli.startInBackground(...args),
      resumeInBackground: (...args) => cli.resumeInBackground(...args),
      attach(prepared) {
        const command = calls.terminal(prepared)
        return 'reason' in command
          ? { ok: false, failure: refusalFailure(command.reason) }
          : { ok: true, value: command }
      },
      stop: (attachId) => fromSession(() => cli.stop(attachId)),
      remove: (attachId) => fromSession(() => cli.remove(attachId)),
      ...sessionReadSupport(listSessions, cli, metadata)
    }
  }
}
