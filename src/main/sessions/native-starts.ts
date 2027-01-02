import { sessionControl } from './session-control'
/** Native Aufträge des Session-Dienstes. Der Aufrufer prüft seine Rechte bis zur Übergabe. */
import type { NativeSessions } from './native-sessions'
import type { NativeConversation } from './native-conversation'
import { startNative } from './start-native'

type Store = Pick<NativeSessions, 'deleteHistory'>
type Item = NativeConversation

/** Ein bereits übergebener Auftrag kann trotz Speicherfehler laufen. Nur leere Chats aufräumen. */
async function discard(store: Store, item: Item) {
  const { environment, conversation } = item.entry
  if (conversation.history.length || item.running()) return false
  if (conversation.snapshot.phase !== 'ended') {
    const closed = await sessionControl.stop('native', item)
    if ('reason' in closed || conversation.history.length) return false
  }
  const removed = store.deleteHistory(environment, conversation.snapshot.sessionId)
  return 'value' in removed
}

/** Der erste Auftrag benutzt dasselbe Startprotokoll wie ein Folgeauftrag. */
async function deliver<T extends object>(item: Item, commandId: string | undefined, send: () => Promise<T>) {
  const recorded = () =>
    commandId !== undefined && item.entry.conversation.history.some((turn) => turn.commandId === commandId)
  try {
    const reply = await send()
    if ('reason' in reply && reply.reason === 'storage' && recorded()) return { reason: 'unclear' } as const
    return reply
  } catch (error) {
    if (recorded()) {
      return { reason: 'unclear' } as const
    }
    throw error
  }
}

async function first<T extends object>(store: Store, item: Item, send: () => Promise<T>, removed?: () => void) {
  const result = await send()
  if ('reason' in result && result.reason !== 'unclear' && result.reason !== 'unknown' && (await discard(store, item)))
    removed?.()
  return result
}
type FirstChoice = {
  root: Parameters<NativeSessions['open']>[0]
  folder: string | undefined
  provider: NonNullable<Parameters<NativeSessions['open']>[2]>
  request?: string | undefined
}
/** Ein Befehl für Öffnen und Erstauftrag. Die Vorbereitung läuft unter der reservierten Kennung. */
async function begin(
  store: Pick<NativeSessions, 'open' | 'find' | 'deleteHistory'>,
  { root, folder, provider, request }: FirstChoice,
  send: (item: Item) => ReturnType<Item['start']>
): ReturnType<Item['start']> {
  const opened = await store.open(root, folder, provider, request, undefined, true)
  if ('reason' in opened) return opened
  const found = store.find(root, opened.value.snapshot.sessionId)
  if ('reason' in found) return found
  const item = found.value
  const reply = await first(store, item, async () => {
    try {
      return await send(item)
    } catch (error) {
      if (item.entry.conversation.history.length) return { value: item.entry.conversation }
      await discard(store, item)
      throw error
    }
  })
  return 'reason' in reply && item.entry.conversation.history.length ? { value: item.entry.conversation } : reply
}
export const nativeStarts = {
  begin,
  first,
  open(store: Pick<NativeSessions, 'open'>, ...args: Parameters<NativeSessions['open']>) {
    return store.open(...args)
  },
  linked(store: Pick<NativeSessions, 'openLinked'>, ...args: Parameters<NativeSessions['openLinked']>) {
    return store.openLinked(...args)
  },
  fork(store: Pick<NativeSessions, 'fork'>, ...args: Parameters<NativeSessions['fork']>) {
    return store.fork(...args)
  },
  submit(item: Item, ...args: Parameters<Item['start']>) {
    return deliver(item, args[0].commandId, () => item.start(...args))
  },
  discard,
  send: sendNative
}
// Fenster und Geräte erhalten die ursprüngliche Fehlermeldung. Der Kontext verbucht
// den Ausgang über seinen eigenen Übergabebeleg in startNative.
export function sendNative(...args: Parameters<typeof startNative>) {
  return startNative(...args)
}
