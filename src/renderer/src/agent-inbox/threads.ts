import type { AgentProfile, InboxMessage, InboxSnapshot } from '../../../shared/agent-inbox/model'

export const INBOX_OWNER = 'human:owner'
export const inboxFilters = ['needs', 'unread', 'all', 'archive'] as const
export type InboxFilter = (typeof inboxFilters)[number]
export type InboxThread = InboxSnapshot['threads'][number]
export type InboxReference = InboxThread['references'][number]

export interface InboxRow {
  thread: InboxThread
  latest: InboxMessage | undefined
  unread: number
  questions: number
  invalid: boolean
}

export function profileOf(participant: string, profiles: readonly AgentProfile[]): AgentProfile | undefined {
  return participant.startsWith('agent:')
    ? profiles.find(({ id }) => id === participant.slice('agent:'.length))
    : undefined
}

export function nameOf(participant: string, profiles: readonly AgentProfile[], owner: string): string {
  return participant === INBOX_OWNER
    ? owner
    : (profileOf(participant, profiles)?.name ?? participant.split(':')[1] ?? participant)
}

export function referenceKey(reference: InboxReference): string {
  return reference.kind === 'epic' ? reference.id : reference.path
}

export function referenceLabel(reference: InboxReference): string {
  if (reference.kind === 'epic') return reference.id
  const parts = reference.path.split('/')
  const file = parts.at(-1) ?? reference.path
  if (reference.kind === 'feature') return file === 'spec.md' ? (parts.at(-2) ?? file) : file
  const number = /^(\d+)-/.exec(file)?.[1]
  if (reference.kind === 'ticket' && number && parts.at(-2) === 'issues')
    return `${parts.at(-3) ?? ''} #${number}`.trim()
  return reference.path
}

/** Die Frage bleibt beim Lesen offen. Eine verknüpfte Entscheidung oder Antwort schließt sie. */
function openQuestions(messages: readonly InboxMessage[]): number {
  const answered = new Set(
    messages
      .filter(({ from, kind }) => from === INBOX_OWNER && (kind === 'decision' || kind === 'response'))
      .map(({ replyTo }) => replyTo)
  )
  return messages.filter(
    ({ kind, to, id }) =>
      (kind === 'question' || kind === 'decision_request') && to.includes(INBOX_OWNER) && !answered.has(id)
  ).length
}

export function inboxRows(snapshot: InboxSnapshot, seen: ReadonlySet<string>): InboxRow[] {
  const invalidThreads = new Set(
    snapshot.diagnostics
      .filter(({ kind }) => kind === 'thread' || kind === 'message')
      .map(({ entry }) => entry.split('/')[2])
  )
  return snapshot.threads
    .map((thread) => ({
      thread,
      latest: thread.messages.at(-1),
      unread: thread.messages.filter(({ id, from, isNew }) => isNew && from !== INBOX_OWNER && !seen.has(id)).length,
      questions: openQuestions(thread.messages),
      invalid: invalidThreads.has(thread.id)
    }))
    .sort(
      (a, b) =>
        (b.latest?.createdAt ?? b.thread.createdAt).localeCompare(a.latest?.createdAt ?? a.thread.createdAt) ||
        a.thread.id.localeCompare(b.thread.id)
    )
}

export function matchesFilter(row: InboxRow, filter: InboxFilter): boolean {
  if (row.thread.lifecycle === 'archived') return filter === 'archive'
  return filter === 'all' || (filter === 'unread' && row.unread > 0) || (filter === 'needs' && row.questions > 0)
}
