import type { StartScreen } from '../../../shared/terminal'
import { api } from '../app/api'
import { useCommandTerminal } from './use-command-terminal'
import type { TerminalViewModel } from './use-terminal-view'

/**
 * Das Terminal, in dem `claude --bg` beim Start einer neuen Session nach einer
 * Bestätigung fragt (`StartTerminal.vue`). Es zeigt nur diesen einen Aufruf.
 * Verschwindet es, bricht der Start ab: Claude Code hört dann ohne Session auf.
 */
export function useStartTerminal(requestId: () => number, ready: (screen: StartScreen) => void): TerminalViewModel {
  return useCommandTerminal([requestId], ready, () => api.newSession.closeTerminal({ requestId: requestId() })).view
}
