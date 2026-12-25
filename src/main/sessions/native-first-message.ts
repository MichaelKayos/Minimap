/**
 * Der Thread eines Gesprächs ohne Auftrag (cli-aufrufe/58): Bekommt der Anbieter vor der ersten Nachricht einen neuen
 * Prozess, kann ein neuer Thread an die Stelle des leeren treten. Seine `threadId` steht im gespeicherten Stand und in
 * der Belegung, bevor die Nachricht hinausgeht. Mit dem ersten notierten Auftrag endet das, gleich wie er ausging.
 */
import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { NativeEntry } from './native-store'
import type { nativeWriter } from './native-writer'
import { bounded } from './native-recovery'

interface Parts {
  entry: NativeEntry
  provider: NativeAgentProvider
  writer: Pick<ReturnType<typeof nativeWriter>, 'follow'>
  refresh: (snapshot: NativeSnapshot) => void
  save: () => NativeReply<true>
}

export function nativeFirstMessage(
  { entry, provider, writer, refresh, save }: Parts,
  attached: () => boolean,
  lost: () => void
) {
  let dropped = false
  const current = () => entry.conversation.snapshot
  /** Minimap kennt keinen Auftrag, auch keinen mit unklarem Ausgang (er bleibt im Verlauf). */
  const empty = () => current().lastRun === null && entry.conversation.history.length === 0

  /** Merkt, ob die Verbindung verloren ging; ein vom Nutzer beendetes Gespräch zählt nicht. */
  function note(event: NativeEvent) {
    dropped = event.kind === 'connection-lost'
  }

  /** Ob die erste Nachricht die verlorene Verbindung selbst erneuern darf. */
  const reconnects = () => dropped && !attached() && empty()

  /** Wartet begrenzt auf das Ende des alten Prozesses; bis dahin wiese der Anbieter das Fortsetzen als `busy` ab. */
  async function settled(): Promise<void> {
    if (reconnects()) await bounded(provider.close(current().sessionId))
  }

  /** Legt den Thread fest, an den die erste Nachricht geht: gespeichert und belegt, bevor sie hinausgeht. */
  async function bindThread(): Promise<NativeReply<true>> {
    if (!provider.ready || !empty()) return { value: true }
    const { sessionId, threadId } = current()
    const reply = await provider.ready(sessionId)
    if ('reason' in reply) return reply
    if (!attached()) return { reason: 'connection-lost' }
    if (reply.value === threadId) return { value: true }
    refresh({ ...current(), threadId: reply.value })
    if (writer.follow()) return save()
    lost()
    return { reason: 'busy' }
  }

  /** Der letzte Schritt vor dem Versand; `context` ist der vorbereitete Kontext der Nachricht. Sendet nichts. */
  async function prepare<T>(context: NativeReply<T>): Promise<NativeReply<T>> {
    if ('reason' in context) return context
    const thread = await bindThread()
    return 'reason' in thread ? thread : context
  }

  return { empty, note, reconnects, settled, prepare }
}
