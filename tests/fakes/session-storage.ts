import {
  storageClient,
  type StorageRequest,
  type StorageChange,
  type StorageReason
} from '@src/main/ports/session-storage'
import type { SessionId } from '@src/shared/brands'

type Change<K> = Extract<StorageChange, { kind: K }>
function empty() {
  return {
    migrated: false,
    sessions: new Map<SessionId, Change<'session'>>(),
    aliases: new Map<string, SessionId>(),
    relations: new Map<string, Change<'relation'>>(),
    events: new Map<string, Change<'event'>[]>(),
    payload: new Map<SessionId, string>(),
    cache: new Map<SessionId, string>()
  }
}
type State = ReturnType<typeof empty>
function key({ provider, scope, account, thread }: Change<'alias'>['alias']) {
  return JSON.stringify([provider, scope, account, thread])
}
function unique<K, V>(map: Map<K, V>, id: K, value: V): StorageReason | undefined {
  if (map.has(id)) return 'conflict'
  map.set(id, value)
  return undefined
}

function advance(
  state: State,
  session: Change<'session'>,
  item: Change<'event' | 'update'>
): StorageReason | undefined {
  const { sessionId, generation } = item
  if (generation < session.generation) return 'stale'
  if (generation > session.generation + (item.kind === 'update' ? 1 : 0)) return 'gap'
  if (item.kind === 'update') {
    state.sessions.set(sessionId, { ...item, kind: 'session' })
    return undefined
  }
  const id = JSON.stringify([sessionId, generation])
  const events = state.events.get(id) ?? []
  if (item.sequence > events.length + 1) return 'gap'
  if (item.sequence <= events.length || events.some((event) => item.id === event.id)) return 'conflict'
  state.events.set(id, [...events, item])
  return undefined
}

function content(state: State, item: Change<'payload' | 'cache'>): StorageReason | undefined {
  const { sessionId, data } = item
  if (data === null) {
    state.cache.delete(sessionId)
    return undefined
  }
  if (!state.sessions.has(sessionId)) return 'conflict'
  state[item.kind].set(sessionId, data)
  return undefined
}

function apply(state: State, item: StorageChange): StorageReason | undefined {
  const { sessionId } = item
  if (item.kind === 'session') return unique(state.sessions, sessionId, item)
  if (item.kind === 'payload' || item.kind === 'cache') return content(state, item)
  const session = state.sessions.get(sessionId)
  if (!session) return 'conflict'
  if (item.kind === 'alias') return unique(state.aliases, key(item.alias), sessionId)
  if (item.kind === 'relation') {
    if (!state.sessions.has(item.target)) return 'conflict'
    return unique(state.relations, JSON.stringify([sessionId, item.target, item.relation]), item)
  }
  return advance(state, session, item)
}

function page(state: State, q: Extract<StorageRequest, { limit: number }>) {
  switch (q.op) {
    case 'page':
      return [...state.sessions.values()].slice(q.offset, q.offset + q.limit)
    case 'relations':
      return [...state.relations.values()].filter((item) => item.sessionId === q.id).slice(q.offset, q.offset + q.limit)
    case 'events':
      return (state.events.get(JSON.stringify([q.id, q.generation])) ?? []).slice(q.after, q.after + q.limit)
  }
}

function read(state: State, q: Exclude<StorageRequest, { op: 'commit' | 'migrate' | 'close' }>) {
  if ('limit' in q) return page(state, q)
  switch (q.op) {
    case 'migrated':
      return state.migrated
    case 'session':
      return state.sessions.get(q.id)
    case 'resolve':
      return state.aliases.get(key(q.key))
    case 'payload':
    case 'cache':
      return state[q.op].get(q.id)
  }
}

/** Jeder Aufruf des Öffners teilt sich denselben Bestand, auch nach close. */
export function memorySessionStorage() {
  let state = empty()
  function write(changes: readonly StorageChange[], migrate: boolean) {
    if (migrate && (state.migrated || state.sessions.size)) return { reason: 'conflict' }
    const next = structuredClone(state)
    for (const item of structuredClone(changes)) {
      const reason = apply(next, item)
      if (reason) return { reason }
    }
    next.migrated ||= migrate
    state = next
    return true
  }
  return () => {
    return storageClient(async (q) => {
      if (q.op === 'close') return true
      if ('changes' in q) return write(q.changes, q.op === 'migrate')
      return read(state, q)
    })
  }
}
