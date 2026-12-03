/** Anfragen des Bereichs Terminal. */
import type { WebContents } from 'electron'
import { channels } from '../../../shared/channels'
import { terminalOwner } from '../../terminals'
import { focusWindowOf } from '../../windows'

/** Ist die Session in einem anderen Fenster offen, kommt es nach vorn und zeigt sie. */
export function showTerminalElsewhere(sessionId: string, asking: WebContents): boolean {
  const owner = terminalOwner(sessionId)
  if (!owner || owner === asking) return false
  focusWindowOf(owner)
  owner.send(channels.showTerminal, sessionId)
  return true
}
