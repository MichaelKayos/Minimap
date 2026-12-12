import { Failed } from '../../shared/failure'
import type { AgentSessions, SessionResult } from '../ports/agent-provider'
import type { AttachId, ClaudeCli, TerminalCommand } from '../ports/claude-cli'
import type { ClaudeData, SessionPreferences } from '../ports/claude-data'

/** Die vorhandenen Session-Abläufe erwarten ihre bisherigen Fehler, etwa die Trust-Rückfrage beim Start. */
function previousValue<T>(result: SessionResult<T>): T {
  if (!result.ok) throw new Failed(result.failure)
  return result.value
}

export function sessionParts(
  sessions: AgentSessions,
  preferences: SessionPreferences
): {
  cli: ClaudeCli
  data: ClaudeData
  attach(id: AttachId): TerminalCommand
} {
  return {
    cli: {
      ...sessions.probes,
      listAgents: (...args) => sessions.listAgents(...args).then(previousValue),
      startInBackground: (...args) => sessions.startInBackground(...args).then(previousValue),
      resumeInBackground: (...args) => sessions.resumeInBackground(...args).then(previousValue),
      stop: (...args) => sessions.stop(...args).then(previousValue),
      remove: (...args) => sessions.remove(...args).then(previousValue)
    },
    data: {
      ...sessions.metadata,
      settingsVariables: preferences.settingsVariables,
      bypassDisclaimerAccepted: () => preferences.bypassDisclaimerAccepted(),
      claudeDefaults: (...args) => preferences.claudeDefaults(...args),
      listSessions: () => sessions.listSessions().then(previousValue),
      async watchTranscripts(changed) {
        const index = await sessions.metadata.watchTranscripts(changed)
        return { ...index, historyOf: (...args) => sessions.historyOf(index, ...args).then(previousValue) }
      }
    },
    attach: (id) => previousValue(sessions.attach(id))
  }
}
