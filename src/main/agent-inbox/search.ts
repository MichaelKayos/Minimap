import type { InboxMessage, InboxSnapshot, Thread } from '../../shared/agent-inbox/model'
import { INBOX_SEARCH_LIMIT, queryTerms, type InboxHit } from '../../shared/agent-inbox/inbox-search'
import type { Delivery } from '../../shared/agent-inbox/delivery'
import { INBOX_OWNER } from '../../shared/agent-inbox/questions'
import { SHIPPED_AGENT_ADDRESS, SHIPPED_AGENT_NAME } from '../../shared/agent-profiles/shipped-agent'

type Term = ReturnType<typeof queryTerms>[number]
interface Dynamic {
  status: Map<string, Set<string>>
  seen: ReadonlySet<string>
  deferred: Record<string, number>
}
type Names = Map<string, string>

function normalized(value: string) {
  return value.normalize('NFC').toLowerCase()
}
function address(value: string, names: Names) {
  return normalized(value + ' ' + (names.get(value) ?? ''))
}
function referenceText(path: string) {
  const match = /([^/]+)\/issues\/(\d+)[^/]*$/.exec(path)
  return match ? path + ' ' + match[1] + ' #' + match[2] + ' ' + match[1] + '/' + match[2] : path
}

function destinations(thread: Thread, message?: InboxMessage) {
  const links = [...thread.references, ...(message?.references ?? [])]
  const artifacts = [
    ...(message?.context?.artifacts ?? []),
    ...links.filter((l) => l.kind === 'artifact').map((l) => l.path)
  ]
  const locations = links.map((l) => (l.kind === 'epic' ? l.id : referenceText(l.path)))
  return { artifacts, locations }
}

function questionText(question: InboxMessage['question']) {
  return question ? [question.reason, question.impact, ...question.options] : []
}

function project(thread: Thread, message: InboxMessage | undefined, names: Names) {
  const { artifacts, locations } = destinations(thread, message)
  const from = address(message?.from ?? thread.createdBy, names)
  const to = (message?.to ?? []).map((id) => address(id, names))
  const agents = thread.participants.map((id) => address(id, names))
  const parts = [
    message?.body,
    thread.title,
    ...questionText(message?.question),
    from,
    ...to,
    ...agents,
    ...locations,
    ...artifacts,
    message?.context?.ticket
  ]
  const text = parts.filter(Boolean).join('\n').normalize('NFC')
  return {
    threadId: thread.id,
    id: message?.id,
    text,
    flat: normalized(text),
    from,
    to,
    agents,
    kind: message?.kind,
    ticket: normalized([...locations, message?.context?.ticket].join('\n')),
    archived: thread.lifecycle === 'archived',
    createdAt: message?.createdAt ?? thread.createdAt,
    unread: !!message && message.from !== INBOX_OWNER && message.to.includes(INBOX_OWNER),
    artifact: !!artifacts.length,
    reference: !!locations.length
  }
}
type Row = ReturnType<typeof project>

function stateMatches(row: Row, value: string, info: Dynamic) {
  if (value === 'archived') return row.archived
  if (value === 'open') return !row.archived
  if (!row.id) return false
  if (value === 'unread') return row.unread && !info.seen.has(row.id)
  return value === 'deferred' && !!info.deferred[row.id]
}

function kindMatches(kind: Row['kind'], value: string) {
  return kind === value || (value === 'decision' && kind === 'decision_request')
}

function matches(row: Row, { key, value }: Term, info: Dynamic): boolean {
  switch (key) {
    case 'from':
      return row.from.includes(value)
    case 'to':
      return row.to.some((t) => t.includes(value))
    case 'agent':
      return row.agents.some((t) => t.includes(value))
    case 'ticket':
      return row.ticket.includes(value)
    case 'type':
      return kindMatches(row.kind, value)
    case 'has':
      return value === 'artifact' ? row.artifact : value === 'reference' && row.reference
    case 'status':
      return !!row.id && !!info.status.get(row.id)?.has(value)
    case 'is':
      return stateMatches(row, value, info)
    case 'before':
      return Number.isFinite(Date.parse(value)) && Date.parse(row.createdAt) < Date.parse(value)
    case undefined:
      return row.flat.includes(value)
  }
}

function excerpt(row: Row, terms: Term[]): string {
  const match = terms.find((t) => !t.key)
  const offset = match ? row.flat.indexOf(match.value) : 0
  const start = Math.max(0, offset - 45)
  return (
    (start ? '…' : '') +
    row.text.slice(start, start + 200).replace(/\s+/g, ' ') +
    (row.text.length > start + 200 ? '…' : '')
  )
}

const yieldLoop = () => new Promise<void>((resolve) => setImmediate(resolve))

async function projectSnapshot(snapshot: InboxSnapshot) {
  const rows: Row[] = []
  // Der mitgelieferte Agent hat kein Profil im Projekt; gibt es dort eines mit seiner Kennung, gilt dessen Name.
  const names: Names = new Map([[SHIPPED_AGENT_ADDRESS, SHIPPED_AGENT_NAME]])
  for (const { id, name } of snapshot.profiles) names.set('agent:' + id, name)
  for (const thread of snapshot.threads) {
    if (!thread.messages.length) rows.push(project(thread, undefined, names))
    for (const message of thread.messages) {
      rows.push(project(thread, message, names))
      if (rows.length % 64 === 0) await yieldLoop()
    }
  }
  return rows.sort((a, b) => (a.createdAt === b.createdAt ? 0 : a.createdAt > b.createdAt ? -1 : 1))
}

function byMessage(deliveries: Delivery[]) {
  const status = new Map<string, Set<string>>()
  for (const delivery of deliveries) {
    const states = status.get(delivery.messageId) ?? new Set<string>()
    states.add(delivery.status)
    status.set(delivery.messageId, states)
  }
  return status
}

/** Nur der aktuelle geprüfte Bestand ist maßgeblich. Projektion und Suche geben die Ereignisschleife frei. */
export function createInboxSearch() {
  const indexes = new WeakMap<InboxSnapshot, Promise<Row[]>>()
  async function search(
    snapshot: InboxSnapshot,
    query: string,
    deliveries: Delivery[],
    seen: ReadonlySet<string> = new Set(),
    deferred: Record<string, number> = {}
  ) {
    const terms = queryTerms(query)
    const hits: InboxHit[] = []
    if (!terms.length) return hits
    const projected = indexes.get(snapshot) ?? projectSnapshot(snapshot)
    indexes.set(snapshot, projected)
    const info = { status: byMessage(deliveries), seen, deferred }
    const rows = await projected
    for (const [index, row] of rows.entries()) {
      if (index % 128 === 0) await yieldLoop()
      if (!terms.every((term) => matches(row, term, info))) continue
      hits.push({ threadId: row.threadId, messageId: row.id, excerpt: excerpt(row, terms) })
      if (hits.length === INBOX_SEARCH_LIMIT) break
    }
    return hits
  }
  return Object.assign(search, {
    async rebuild(snapshot: InboxSnapshot) {
      const rebuilt = projectSnapshot(snapshot)
      indexes.set(snapshot, rebuilt)
      await rebuilt
    }
  })
}
