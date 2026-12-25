import { Failed } from '../../shared/failure'
import type { AgentSessions, SessionResult } from '../ports/agent-provider'
import type { PreparedCall } from '../ports/agent-cli'
import type { ClaudeCli, TerminalCommand } from '../ports/claude-cli'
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
  attach(prepared: PreparedCall): TerminalCommand
} {
  return {
    cli: {
      ...sessions.probes,
      listAgents: (...args) => sessions.listAgents(...args).then(previousValue),
      ...(sessions.checkStart && { checkStart: sessions.checkStart }),
      ...(sessions.accountOf && { accountOf: sessions.accountOf }),
      ...(sessions.attachPlace && { attachPlace: sessions.attachPlace }),
      ...(sessions.noteStarted && { noteStarted: sessions.noteStarted }),
      startInBackground: (...args) => sessions.startInBackground(...args),
      resumeInBackground: (...args) => sessions.resumeInBackground(...args),
      stop: (...args) => sessions.stop(...args).then(previousValue),
      remove: (...args) => sessions.remove(...args).then(previousValue)
    },
    data: {
      ...sessions.metadata,
      settingsVariables: preferences.settingsVariables,
      bypassDisclaimerAccepted: (account) => preferences.bypassDisclaimerAccepted(account),
      claudeDefaults: (...args) => preferences.claudeDefaults(...args),
      autoModeHidden: (...args) => preferences.autoModeHidden(...args),
      listSessions: () => sessions.listSessions().then(previousValue),
      ...(sessions.unreadAccounts && { unreadAccounts: sessions.unreadAccounts }),
      async watchTranscripts(changed) {
        const index = await sessions.metadata.watchTranscripts(changed)
        return { ...index, historyOf: (...args) => sessions.historyOf(index, ...args).then(previousValue) }
      }
    },
    attach: (prepared) => previousValue(sessions.attach(prepared))
  }
}
