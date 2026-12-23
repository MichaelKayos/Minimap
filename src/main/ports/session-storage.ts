import * as v from 'valibot'
import { sessionIdSchema as sessionId, type SessionId } from '../../shared/brands'

const text = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.check((value) => !value.includes('\0'))
)
const generation = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const data = v.string()
const alias = v.strictObject({ provider: text, instance: text, scope: text, account: text, thread: text })
const session = v.strictObject({ kind: v.literal('session'), sessionId, generation, data })
const event = v.strictObject({
  kind: v.literal('event'),
  sessionId,
  generation,
  sequence: v.pipe(generation, v.minValue(1)),
  id: text,
  data
})
const relation = v.strictObject({ kind: v.literal('relation'), sessionId, target: sessionId, relation: text })
const change = v.variant('kind', [
  session,
  event,
  relation,
  v.strictObject({ kind: v.literal('update'), sessionId, generation, data }),
  v.strictObject({ kind: v.literal('alias'), sessionId, alias }),
  v.strictObject({ kind: v.literal('payload'), sessionId, data }),
  v.strictObject({ kind: v.literal('cache'), sessionId, data: v.nullable(data) })
])
export type StorageChange = v.InferOutput<typeof change>
type Alias = v.InferOutput<typeof alias>
const reasons = v.picklist(['corrupt', 'busy', 'unsupported-version', 'storage', 'conflict', 'stale', 'gap'])
export type StorageReason = v.InferOutput<typeof reasons>
export type StorageReply<T> = { value: T } | { reason: StorageReason }

/**
 * Das Register enthält nur die Übersicht. Dauerhafte native Inhalte (payload) und
 * löschbare Kopien (cache) werden getrennt geladen. Das jeweilige Fachschema
 * prüft die undurchsichtigen Daten beim Lesen. Keine Laufzeitrechte ableiten.
 * Eine Instanz ist ein Zugang, kein eigener Speicher. Nur bestätigte Konten
 * mit demselben Anbieter, Speicherbereich und Thread teilen eine Zuordnung.
 */
export interface SessionStorage {
  /** Atomar in angegebener Reihenfolge. update hält die Generation oder erhöht sie um eins. */
  commit(changes: readonly StorageChange[]): Promise<StorageReply<true>>
  /** Nur in ein leeres Register. Die Markierung gehört zur selben Transaktion. */
  migrate(changes: readonly StorageChange[]): Promise<StorageReply<true>>
  migrated(): Promise<StorageReply<boolean>>
  session(id: SessionId): Promise<StorageReply<v.InferOutput<typeof session> | undefined>>
  resolve(key: Alias): Promise<StorageReply<SessionId | undefined>>
  page(offset?: number, limit?: number): Promise<StorageReply<v.InferOutput<typeof session>[]>>
  relations(id: SessionId, offset?: number, limit?: number): Promise<StorageReply<v.InferOutput<typeof relation>[]>>
  /** Folge je Generation ab eins. after ist die letzte bereits gelesene Nummer. */
  events(
    id: SessionId,
    generation: number,
    after?: number,
    limit?: number
  ): Promise<StorageReply<v.InferOutput<typeof event>[]>>
  payload(id: SessionId): Promise<StorageReply<string | undefined>>
  cache(id: SessionId): Promise<StorageReply<string | undefined>>
  close(): Promise<StorageReply<true>>
}

export type StorageRequest =
  | { op: 'commit' | 'migrate'; changes: readonly StorageChange[] }
  | { op: 'migrated' }
  | { op: 'close' }
  | { op: 'session' | 'payload' | 'cache'; id: SessionId }
  | { op: 'resolve'; key: Alias }
  | { op: 'page'; offset: number; limit: number }
  | { op: 'relations'; id: SessionId; offset: number; limit: number }
  | { op: 'events'; id: SessionId; generation: number; after: number; limit: number }

const size = (n: number) => (Number.isSafeInteger(n) ? Math.min(250, Math.max(1, n)) : 100)
const failure = v.object({ reason: reasons })
const success = v.literal(true)

/** Gemeinsame Prüfung an der Portgrenze, auch für den Ersatz. */
export function storageClient(send: (request: StorageRequest) => Promise<unknown>): SessionStorage {
  let closed = false
  async function call<T>(request: StorageRequest, schema: v.GenericSchema<unknown, T>): Promise<StorageReply<T>> {
    if (closed) return { reason: 'storage' }
    if (request.op === 'close') closed = true
    let reply: unknown
    try {
      reply = await send(request)
    } catch {
      return { reason: 'storage' }
    }
    const refused = v.safeParse(failure, reply)
    if (refused.success) return refused.output
    const read = v.safeParse(schema, reply)
    return read.success ? { value: read.output } : { reason: 'corrupt' }
  }
  async function write(op: 'commit' | 'migrate', changes: readonly StorageChange[]): Promise<StorageReply<true>> {
    if (!changes.every((item) => v.is(change, item))) return { reason: 'conflict' }
    return call({ op, changes }, success)
  }
  return {
    commit: (changes) => write('commit', changes),
    migrate: (changes) => write('migrate', changes),
    migrated: () => call({ op: 'migrated' }, v.boolean()),
    session: (id) => call({ op: 'session', id }, v.optional(session)),
    resolve: async (key) =>
      v.is(alias, key) ? call({ op: 'resolve', key }, v.optional(sessionId)) : { reason: 'conflict' },
    page: (offset = 0, limit = 100) => call({ op: 'page', offset, limit: size(limit) }, v.array(session)),
    relations: (id, offset = 0, limit = 100) =>
      call({ op: 'relations', id, offset, limit: size(limit) }, v.array(relation)),
    events: (id, generation, after = 0, limit = 100) =>
      call({ op: 'events', id, generation, after, limit: size(limit) }, v.array(event)),
    payload: (id) => call({ op: 'payload', id }, v.optional(data)),
    cache: (id) => call({ op: 'cache', id }, v.optional(data)),
    close: () => call({ op: 'close' }, success)
  }
}
