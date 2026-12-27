import { managedArtifact } from '../../../shared/agent-inbox/artifacts'
import type { InboxMessage, InboxSnapshot } from '../../../shared/agent-inbox/model'
import type { AgentProfile } from '../../../shared/agent-profiles/model'

import { INBOX_OWNER, openQuestions } from '../../../shared/agent-inbox/questions'

export { INBOX_OWNER }
import type { InboxFilter } from '../../../shared/agent-inbox/view-memory'
export type { InboxFilter }
export type InboxThread = InboxSnapshot['threads'][number]
export type InboxReference = InboxThread['references'][number]

export interface InboxRow {
  thread: InboxThread
  latest: InboxMessage | undefined
  unread: number
  questions: number
  attention?: number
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

/** Die Namen der Agenten eines Chats, ohne den Besitzer der Inbox. */
export function agentNames(participants: readonly string[], profiles: readonly AgentProfile[], owner: string): string {
  return participants
    .filter((one) => one !== INBOX_OWNER)
    .map((one) => nameOf(one, profiles, owner))
    .join(', ')
}

export function referenceKey(reference: InboxReference): string {
  return reference.kind === 'epic' ? reference.id : reference.path
}

export function referenceLabel(reference: InboxReference): string {
  if (reference.kind === 'epic') return reference.id
  const parts = reference.path.split('/')
  const file = parts.at(-1) ?? reference.path
  if (reference.kind === 'artifact' && managedArtifact(reference.path)) return file.replace(/^[a-f0-9-]{36}-/, '')
  if (reference.kind === 'feature') return file === 'spec.md' ? (parts.at(-2) ?? file) : file
  const number = /^(\d+)-/.exec(file)?.[1]
  if (reference.kind === 'ticket' && number && parts.at(-2) === 'issues')
    return `${parts.at(-3) ?? ''} #${number}`.trim()
  return reference.path
}

/** Die Zeit einer Nachricht, kurz: heute die Uhrzeit, sonst das Datum. Liste der Inbox und Seitenleiste. */
export function shortTime(timestamp: string, locale: string, now = new Date()): string {
  const date = new Date(timestamp)
  const options: Intl.DateTimeFormatOptions =
    date.toDateString() === now.toDateString() ? { timeStyle: 'short' } : { dateStyle: 'short' }
  return new Intl.DateTimeFormat(locale, options).format(date)
}

export function isIncoming(message: InboxMessage): boolean {
  return message.from !== INBOX_OWNER && message.to.includes(INBOX_OWNER)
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
      unread: thread.messages.filter((message) => isIncoming(message) && !seen.has(message.id)).length,
      questions: openQuestions(thread.messages).length,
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
  return (
    filter === 'all' ||
    (filter === 'unread' && row.unread > 0) ||
    (filter === 'needs' && (row.attention ?? row.questions) > 0)
  )
}
