/** Ein Schreiber je Session und Anbieter-Thread. Nur ein bestätigtes Prozessende gibt den Platz frei. */
import type { SessionId } from '../../shared/brands'
import type { SessionRecord } from '../../shared/sessions/session-record'
import type { SessionStorage } from '../ports/session-storage'

type Alias = Parameters<SessionStorage['resolve']>[0]
export type SessionOwnership = ReturnType<typeof createSessionOwnership>
export interface WriterLease {
  readonly fence: number
  current(): boolean
  release(confirmed: boolean): void
}

interface Book {
  fenceFloor?(): number
  get(id: SessionId): SessionRecord | undefined
  writerChanged(id: SessionId, patch: Pick<SessionRecord, 'writer' | 'fence'>): void
}
interface Slot {
  fence: number
  by: string
  key: string | undefined
  waiting: { by: string; accept(next: WriterLease): void }[]
}

/** Die Identität kommt aus dem Tor. Fenster und berechtigte Geräte treten dort als Besitzer auf. */
export function createSessionOwnership(
  book?: Book,
  sameWriter = (holder: string, caller: string) => holder === caller
) {
  const aliases = new Map<SessionId, SessionId>()
  const sessions = new Map<SessionId, Slot>()
  const fences = new Map<SessionId, number>()
  const threads = new Set<string>()
  const localOf = (id: SessionId) => book?.get(id)?.id ?? aliases.get(id) ?? id
  function grant(id: SessionId, by: string, waiting: Slot['waiting'], key?: string): WriterLease {
    const fence = Math.max(fences.get(id) ?? 0, book?.get(id)?.fence ?? 0, book?.fenceFloor?.() ?? 0) + 1
    fences.set(id, fence)
    const slot = { fence, by, waiting, key }
    sessions.set(id, slot)
    if (key) threads.add(key)
    book?.writerChanged(id, { fence, writer: { fence, by } })
    const current = () => sessions.get(id) === slot
    return {
      fence,
      current,
      release(confirmed) {
        if (!confirmed || !current()) return
        sessions.delete(id)
        if (slot.key) threads.delete(slot.key)
        const next = waiting.shift()
        if (next) next.accept(grant(id, next.by, waiting, slot.key))
        else book?.writerChanged(id, { fence, writer: null })
      }
    }
  }
  const keyOf = (alias: Alias) => JSON.stringify([alias.provider, alias.scope, alias.account, alias.thread])
  /** Die Bindung bleibt beim selben Gespräch, auch wenn der Anbieter den leeren Thread ersetzt. */
  function follow(handle: SessionId, lease: WriterLease, alias: Alias) {
    const slot = sessions.get(localOf(handle))
    if (!slot || !lease.current() || slot.fence !== lease.fence) return false
    const key = keyOf(alias)
    if (slot.key === key) return true
    if (threads.has(key)) return false
    if (slot.key) threads.delete(slot.key)
    slot.key = key
    threads.add(key)
    return true
  }
  /** Die Bindung des Threads bleibt bestehen. Eine Übernahme weckt Wartende mit ungültigem Zaun. */
  function handoff(handle: SessionId, lease: WriterLease, by: string, takeOver: boolean) {
    const id = localOf(handle)
    const slot = sessions.get(id)
    if (!slot || !lease.current() || slot.fence !== lease.fence) return
    if (takeOver) for (const waiter of slot.waiting.splice(0)) waiter.accept(lease)
    const next = slot.waiting.shift()
    const granted = grant(id, next?.by ?? by, slot.waiting, slot.key)
    next?.accept(granted)
    return { lease: granted, active: !!next }
  }
  function reserve(handle: SessionId, by: string, alias?: Alias): WriterLease | undefined {
    const id = localOf(handle)
    const key = alias && keyOf(alias)
    const row = book?.get(id)
    if (row?.lifecycle === 'unclear' || (row?.lifecycle === 'unreconciled' && row.holder !== 'external')) return
    if (sessions.has(id) || (key && threads.has(key))) return
    return grant(id, by, [], key)
  }
  function request(handle: SessionId, by: string) {
    const id = localOf(handle)
    const slot = sessions.get(id)
    if (slot && (book?.get(id)?.kind === 'native' || !!slot.key) && sameWriter(slot.by, by)) {
      return { waiting: new Promise<WriterLease>((resolve) => slot.waiting.push({ by, accept: resolve })) }
    }
    const lease = reserve(id, by)
    return lease ? { lease } : { reason: 'session-busy' as const }
  }
  function bind(local: SessionId, conversation: SessionId) {
    if (local === conversation || sessions.has(conversation) || aliases.has(local) || aliases.has(conversation))
      return false
    aliases.set(conversation, local)
    return true
  }
  return {
    sameSession: (a: SessionId, b: SessionId) => localOf(a) === localOf(b),
    occupied: (id: SessionId) => sessions.has(localOf(id)),
    reserve,
    bind,
    request,
    handoff,
    follow,
    accepts: (id: SessionId, fence: number) => sessions.get(localOf(id))?.fence === fence
  }
}
