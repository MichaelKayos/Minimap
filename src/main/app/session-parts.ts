import { Failed } from '../../shared/failure'
import type { AgentSessions, SessionResult } from '../ports/agent-provider'
import type { AttachId, ClaudeCli, TerminalCommand } from '../ports/claude-cli'
import type { ClaudeData, SessionPreferences } from '../ports/claude-data'

/** Nur die älteren Aufrufe erwarten noch Ausnahmen. Start und Fortsetzen reichen das Ergebnis unverändert weiter. */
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
  attach(id: AttachId, cwd?: string): TerminalCommand
} {
  return {
    cli: {
      ...sessions.probes,
      listAgents: (...args) => sessions.listAgents(...args).then(previousValue),
      startInBackground: (...args) => sessions.startInBackground(...args),
      resumeInBackground: (...args) => sessions.resumeInBackground(...args),
      stop: (...args) => sessions.stop(...args).then(previousValue),
      remove: (...args) => sessions.remove(...args).then(previousValue)
    },
    data: {
      ...sessions.metadata,
      settingsVariables: preferences.settingsVariables,
      bypassDisclaimerAccepted: () => preferences.bypassDisclaimerAccepted(),
      claudeDefaults: (...args) => preferences.claudeDefaults(...args),
      autoModeHidden: (...args) => preferences.autoModeHidden(...args),
      listSessions: () => sessions.listSessions().then(previousValue),
      async watchTranscripts(changed) {
        const index = await sessions.metadata.watchTranscripts(changed)
        return { ...index, historyOf: (...args) => sessions.historyOf(index, ...args).then(previousValue) }
      }
    },
    attach: (id, cwd) => previousValue(sessions.attach(id, cwd))
  }
}
