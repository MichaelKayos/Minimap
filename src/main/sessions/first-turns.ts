/** Übergabebeleg für den ersten Auftrag. Der Text steht nur in der Chatdatei. */
import type { SessionId } from '../../shared/brands'
import type { NativeHistory, NativeEntry } from '../ports/native-history'
import type { NativeReply } from '../ports/native-agent-provider'
import type { SessionRecord } from '../../shared/sessions/session-record'

export function firstTurns(
  snapshot: () => { records: readonly SessionRecord[] },
  abandoned: (row: SessionRecord) => boolean,
  remove: (id: SessionId) => boolean,
  markFirst: (id: SessionId) => boolean
) {
  /** Nur aus einem früheren Kern. Ein anderer Prozess kann das Profil noch verwenden. */
  function recoverFirst(
    store: Pick<NativeHistory, 'remove' | 'fateOf' | 'draftInChat'>,
    entries: NativeEntry[]
  ): NativeReply<NativeEntry[]> {
    const pending = snapshot().records.filter(
      (row) => row.kind === 'native' && row.origin.firstTurn === 'prepared' && !row.writer
    )
    if (!pending.length) return { value: entries }
    const hidden = new Set(pending.map((row) => row.id))
    const ids = new Set(pending.filter(abandoned).map((row) => row.id))
    // Nach einem Rückwechsel konnte die ältere App den Chat bereits fortführen.
    const gone = entries.filter(({ draft, conversation: { snapshot, history } }) => {
      const id = snapshot.sessionId
      if (!ids.has(id)) return false
      // Die interne Kopie entsteht schon vor dem Versand und belegt keine Bearbeitung im alten Chat.
      const edited = store.draftInChat?.(id) ?? !!draft
      if (!edited && history.length <= 1 && !history[0]?.events.length) return true
      ids.delete(id)
      if (markFirst(id)) hidden.delete(id)
      return false
    })
    if (gone.length) {
      const result = store.remove(gone.map((entry) => entry.conversation.snapshot.sessionId))
      if ('reason' in result) return result
    }
    for (const id of ids) if (store.fateOf(id) !== 'unreadable') remove(id)
    return { value: entries.filter((entry) => !hidden.has(entry.conversation.snapshot.sessionId)) }
  }
  return { recoverFirst }
}
