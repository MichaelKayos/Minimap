import { agentAvailability } from './agent-availability'
import type { ContinuationSummary } from '../../shared/agent-inbox/jobs'
import type { InboxClaimRow } from './claim-ledger'
import type { ToolCall } from './mcp-tools'
import type { Session } from './mcp-scope'
import { invalid, missing, unauthorized } from './mcp-scope'
import type { InboxScan } from './scan'
import { readInboxDeferrals } from './deferrals'
import { restorePublications } from './publication'
import { openQuestions } from '../../shared/agent-inbox/questions'

type Reader = Pick<Session, 'peer' | 'generation' | 'parts' | 'allowed' | 'actor' | 'scan' | 'permits'>
type Thread = InboxScan['threads'][number]
type Message = Thread['messages'][number]
type Query = Extract<
  ToolCall,
  { name: 'list_agents' | 'list_threads' | 'read_thread' | 'list_messages' | 'delivery_status' }
>
type Item = { key: string; data: unknown }

export function visible(session: Reader) {
  const { scan, actor } = session
  return scan.threads
    .filter((t) => t.participants.includes(actor))
    .map((t) => ({ ...t, messages: t.messages.filter((m) => m.from === actor || m.to.includes(actor)) }))
    .filter((t) => t.messages.length)
}

function page(session: Reader, query: Exclude<Query, { name: 'delivery_status' }>, rows: Item[]) {
  const { cursor, limit, ...filters } = query.arguments
  const digest = session.parts.files.hash.sha256OfText
  const scope = [session.peer.id, session.generation, query.name, filters]
  const token = (item: Item) => digest(JSON.stringify([...scope, item.key]))
  const start = cursor ? rows.findIndex((item) => token(item) === cursor) + 1 : 0
  if (cursor && !start) return invalid
  const items: unknown[] = []
  let bytes = 0
  let last: Item | undefined
  for (const item of rows.slice(start, start + limit)) {
    bytes += Buffer.byteLength(JSON.stringify(item.data))
    // Der Transport bettet die Nutzlast erneut in JSON ein.
    if (bytes > 420000) break
    items.push(item.data)
    last = item
  }
  if (!last && rows.length > start) return { reason: 'limit_reached' } as const
  const next_cursor = last && start + items.length < rows.length ? token(last) : null
  return { value: { items, next_cursor } }
}

async function agents(session: Reader, query: Extract<Query, { name: 'list_agents' }>, claims: InboxClaimRow[]) {
  const delivery = await session.parts.readDelivery?.(session.peer.root)
  if (!session.permits('read')) return unauthorized
  const busy = new Set(
    claims.filter((row) => row.state === 'running' || row.state === 'claimed').map((row) => row.recipient)
  )
  const { capability, query: search } = query.arguments
  const rows = session.scan.profiles.flatMap((profile) => {
    const address = 'agent:' + profile.id
    if (!session.allowed.includes(address)) return []
    if (capability && !profile.capabilities?.includes(capability)) return []
    const description = profile.description ?? ''
    if (search && ![profile.name, address, description].join(' ').toLowerCase().includes(search.toLowerCase()))
      return []
    const activation = profile.provider === 'mailbox' ? 'mailbox' : profile.activation
    return [
      {
        key: address,
        data: {
          address,
          name: profile.name,
          description,
          activation,
          provider: profile.provider,
          availability: agentAvailability(
            profile.id,
            activation,
            busy.has(address),
            session.parts.desktop === true,
            delivery
          ),
          capabilities: profile.capabilities ?? []
        }
      }
    ]
  })
  return page(
    session,
    query,
    rows.sort((a, b) => a.key.localeCompare(b.key))
  )
}

export function status(row: InboxClaimRow) {
  return {
    delivery_id: row.deliveryId,
    message_id: row.messageId,
    recipient: row.recipient,
    state: row.state,
    ...(row.decision?.notificationId ? { decision: row.decision.action.kind, note: row.decision.action.note } : {}),
    revision: row.revision,
    received_at: row.receivedAt,
    started_at: row.startedAt,
    attempts: row.startedAt === undefined ? 0 : 1,
    reason: row.state === 'uncertain' ? 'expired_after_start' : row.state === 'failed' ? 'reported_failed' : undefined,
    expires_at: row.expiresAt,
    result_id: row.resultId,
    via: row.via
  }
}

function deliveryStatus(
  threads: Thread[],
  rows: InboxClaimRow[],
  query: Extract<Query, { name: 'delivery_status' }>,
  actor: string
) {
  const { message_id, delivery_id } = query.arguments
  if (Boolean(message_id) === Boolean(delivery_id)) return invalid
  const ids = new Map(threads.flatMap((t) => t.messages.map((m) => [m.id, m] as const)))
  const matching = rows.filter((row) => {
    const message = ids.get(row.messageId)
    return message && message.fingerprint === row.fingerprint && (message.from === actor || row.recipient === actor)
  })
  if (delivery_id) {
    const row = matching.find((entry) => entry.deliveryId === delivery_id)
    return row ? { value: status(row) } : missing
  }
  if (!message_id || !ids.has(message_id)) return missing
  return { value: { items: matching.filter((row) => row.messageId === message_id).map(status) } }
}

type Origin = 'local' | 'verified' | 'managed' | 'unknown'

// Für die Anzeige allein gilt ein fehlender Beleg als lokale Zuschreibung.
// Die Aktivierungsentscheidung bleibt beim Abgleich mit dem bestätigten Checkout.
async function origins(session: Reader, claims: InboxClaimRow[]): Promise<(message: Message) => Origin> {
  const { parts, peer } = session
  const records = await parts.coordinator.inspectJournal?.('publication', peer.root)
  if (!records || 'reason' in records) return () => 'unknown'
  const ledger = restorePublications({ lines: records.value })
  if ('reason' in ledger) return () => 'unknown'
  const known = new Map([...ledger.records.values()].map((item) => [item.row.messageId, item]))
  const managed = new Set(
    claims
      .filter((item) => item.via === 'automatic' && item.claimId)
      .map((item) => parts.files.hash.sha256OfText(JSON.stringify([peer.id, item.claimId])))
  )
  return (message) => {
    const receipt = known.get(message.id)
    if (!receipt) return 'local'
    const { row, published } = receipt
    if (!published || row.threadId !== message.threadId || row.fingerprint !== message.fingerprint) return 'unknown'
    return row.execution && managed.has(row.execution) ? 'managed' : 'verified'
  }
}

function letter(
  session: Reader,
  m: Message,
  origin: Origin,
  row: InboxClaimRow | undefined,
  until?: number,
  summary?: ContinuationSummary
) {
  const state = until ? 'waiting' : (row?.state ?? (m.expectsResponse ? 'pending_reconciliation' : 'passive'))
  const to = m.from === session.actor ? m.to : [session.actor]
  return {
    key: m.createdAt + '|' + m.id,
    data: {
      ...(row ? status(row) : {}),
      message_id: m.id,
      thread_id: m.threadId,
      created_at: m.createdAt,
      kind: m.kind,
      from: m.from,
      origin,
      to,
      reply_to: m.replyTo,
      expects_response: m.expectsResponse,
      continuation: m.continuation,
      ...(summary
        ? {
            continuation_summary: {
              order_id: summary.orderId,
              condition: summary.condition,
              result_ids: summary.results
            }
          }
        : {}),
      body: m.body,
      context: m.context,
      references: m.references,
      question: m.question,
      priority: m.priority,
      state,
      deferred_until: until ? new Date(until).toISOString() : undefined
    }
  }
}

function visibleSummaries(rows: InboxClaimRow[], actor: string, ids: Set<string>) {
  const result = new Map<string, ContinuationSummary>()
  for (const { summary } of rows) {
    if (summary?.recipient === actor && ids.has(summary.orderId) && summary.results.every((id) => ids.has(id)))
      result.set(summary.triggerId, summary)
  }
  return result
}

async function messages(
  session: Reader,
  threads: Thread[],
  rows: InboxClaimRow[],
  query: Extract<Query, { name: 'read_thread' | 'list_messages' }>
) {
  const threadId = query.name === 'read_thread' ? query.arguments.thread_id : undefined
  if (threadId && !threads.some((t) => t.id === threadId)) return missing
  const own = new Map(rows.filter((r) => r.recipient === session.actor).map((row) => [row.messageId, row]))
  const origin = await origins(session, rows)
  if (!session.permits('read')) return unauthorized
  const visibleIds = new Set(threads.flatMap((thread) => thread.messages.map((message) => message.id)))
  const summaries = visibleSummaries(rows, session.actor, visibleIds)
  const deferred = readInboxDeferrals(session.parts.data, session.peer.root, Date.now())
  const items = threads
    .filter((t) => !threadId || t.id === threadId)
    .flatMap((thread) => {
      const questions = new Set(openQuestions(thread.messages.map((m) => ({ ...m, isNew: false }))).map((q) => q.id))
      return thread.messages
        .filter((m) => threadId || m.to.includes(session.actor))
        .map((m) => {
          const row = own.get(m.id)
          return letter(
            session,
            m,
            origin(m),
            row?.fingerprint === m.fingerprint ? row : undefined,
            questions.has(m.id) ? deferred[m.id] : undefined,
            summaries.get(m.id)
          )
        })
    })
  const state = query.name === 'list_messages' ? query.arguments.state : undefined
  return page(
    session,
    query,
    items.filter((item) => !state || state === item.data.state).sort((a, b) => a.key.localeCompare(b.key))
  )
}

export function read(session: Reader, query: Query, rows: InboxClaimRow[]) {
  if (!session.permits('read')) return unauthorized
  if (query.name === 'list_agents') return agents(session, query, rows)
  const threads = visible(session)
  if (query.name === 'delivery_status') return deliveryStatus(threads, rows, query, session.actor)
  if (query.name === 'list_threads') {
    const { lifecycle, query: search } = query.arguments
    const selected = threads.filter(
      (t) =>
        (!lifecycle || t.lifecycle === lifecycle) && (!search || t.title.toLowerCase().includes(search.toLowerCase()))
    )
    return page(
      session,
      query,
      selected
        .map((t) => ({ key: t.id, data: { thread_id: t.id, title: t.title, lifecycle: t.lifecycle, mode: t.mode } }))
        .sort((a, b) => a.key.localeCompare(b.key))
    )
  }
  return messages(session, threads, rows, query)
}
