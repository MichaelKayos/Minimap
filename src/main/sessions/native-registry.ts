/** Das Register aller nativen Chats im Speicher: einmal gelesen, danach gilt es bis zum Ende der App. */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeHistory } from '../ports/native-history'
import type { NativeConversation } from './native-conversation'
import type { NativeEntry } from './native-store'

export type Registry = Map<SessionId, NativeConversation>

export const entriesIn = (all: NativeReply<Registry>): NativeReply<NativeEntry[]> =>
  'reason' in all ? all : { value: Array.from(all.value.values(), (item) => item.entry) }

/** Die Chats, in denen eine gemerkte Erlaubnis gilt. */
export const allowingIn = (all: NativeReply<Registry>): NativeConversation[] =>
  'reason' in all ? [] : Array.from(all.value.values()).filter((item) => item.grants().length > 0)

interface Around {
  /** Der Chat zu einem gespeicherten Eintrag. */
  recover?: ((entries: NativeEntry[]) => NativeReply<NativeEntry[]>) | undefined
  restore: (entry: NativeEntry) => NativeConversation
  isClosed: () => boolean
}
export function nativeRegister(
  store: Pick<NativeHistory, 'load' | 'save' | 'fateOf'>,
  { restore, isClosed, recover }: Around
) {
  let loaded: { value: Registry } | undefined
  /** Liest beim ersten Aufruf; war der Speicher nicht zu lesen, versucht es der nächste noch einmal. */
  function registry(): NativeReply<Registry> {
    if (loaded) return loaded
    const read = store.load()
    if ('reason' in read) return read
    const current = recover?.(read.value) ?? read
    if ('reason' in current) return current
    loaded = { value: new Map(current.value.map((entry) => [entry.conversation.snapshot.sessionId, restore(entry)])) }
    return loaded
  }
  /** Die Chats, soweit schon gelesen. */
  const present = (): NativeConversation[] => [...(loaded?.value.values() ?? [])]
  return {
    registry,
    present,
    /** Ob ihn jemand ausdrücklich löschte. Fehlt ist nicht gelöscht: Ein beschädigter Chat und einer, den Minimap nicht kennt, sind es nicht. */
    isDeleted(id: string): boolean {
      const all = registry()
      return 'value' in all && !all.value.has(id as SessionId) && store.fateOf(id) === 'deleted'
    },
    /**
     * Ob Minimap diesen Chat hat, auch einen beschädigten. Für Kennungen fremder Sessions ist es
     * nein: Deren Seiten gehen wie immer nach ihrer Frist.
     */
    holds(id: string): boolean {
      const all = registry()
      return 'reason' in all || all.value.has(id as SessionId) || store.fateOf(id) === 'unreadable'
    },
    /** Der Chat dieses Projekts; ein beschädigter hat einen eigenen Grund. */
    find(root: AbsolutePath, id: SessionId): NativeReply<NativeConversation> {
      const all = registry()
      if ('reason' in all) return all
      const found = all.value.get(id)
      if (found?.entry.environment === root) return { value: found }
      return { reason: !found && store.fateOf(id) === 'unreadable' ? 'corrupt' : 'missing' }
    },
    active: (root?: AbsolutePath): NativeConversation[] =>
      present().filter((item) => item.running() && (!root || root === item.entry.environment)),
    /** Sichert, was `content` für diesen Chat ergibt. */
    write(entry: NativeEntry, content: () => NativeEntry): NativeReply<true> {
      if (!loaded || isClosed()) return { reason: 'storage' }
      // Ein gelöschter oder ersetzter Chat kommt durch eine späte Sicherung nicht zurück.
      if (loaded.value.get(entry.conversation.snapshot.sessionId)?.entry !== entry) return { value: true }
      return store.save(content())
    }
  }
}
