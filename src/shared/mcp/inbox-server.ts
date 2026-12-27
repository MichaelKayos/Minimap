/**
 * Der Eintrag eines Clients für das Inbox-Programm: das Programm mit dem Aufruf aus dem Weg `minimap.inbox` des
 * Katalogs (cli-aufrufe/06). Starten wird ihn der Client, nicht Minimap; darum geht er nicht über den Startdienst.
 * `undefined`, wenn sich der Ordner nicht einsetzen lässt.
 */
import { composeCall } from '../cli-calls/compose'
import { inboxServerValues } from '../cli-calls/minimap'

export function inboxServerEntry(command: string, folder: string): { command: string; args: string[] } | undefined {
  const call = composeCall('minimap.inbox', {}, { values: inboxServerValues(folder) })
  return 'reason' in call ? undefined : { command, args: [...call.args] }
}
