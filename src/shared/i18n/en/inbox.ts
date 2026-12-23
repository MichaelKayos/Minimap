import type { inbox as German } from '../de/inbox'

import { searchTools } from './inbox-search'
import { view } from './inbox-view'
import { chatWrites } from './inbox-chat-writes'
import { delivery } from './inbox-delivery'

import { questions } from './inbox-questions'

export const inbox: typeof German = {
  searchTools,
  view,
  chatWrites,
  delivery,
  transcript: {
    open: 'View transcript',
    title: 'Transcript',
    attempt: (name: string, count: number) => `${name} · Attempt ${count}`,
    session: (id: string, name: string) => `Session ${id} · ${name} · read only`,
    roles: { user: 'user', assistant: 'assistant' },
    tool: (name: string) => `assistant · ${name}`,
    back: 'Back',
    loading: 'Loading transcript …',
    empty: 'No transcript',
    unavailable: 'Transcript unavailable'
  },
  questions,
  title: 'Inbox',
  agents: 'Agents',
  newChat: 'New conversation',
  newAgent: 'Create agent',
  filters: {
    running: 'In progress',
    failed: 'Failed',
    later: 'Deferred',
    halted: 'Paused',
    needs: 'Needs you',
    unread: 'Unread',
    all: 'All',
    archive: 'Archive'
  },
  filterLabel: 'Filter',
  search: 'Search messages',
  noMatches: 'No matches',
  noChats: 'No conversations',
  noSelection: 'No conversation selected',
  chats: 'Conversations',
  back: 'Back to list',
  details: 'Details',
  closeDetails: 'Close details',
  menu: 'More actions',
  owner: 'You',
  you: 'you',
  recipients: (names) => `to ${names}`,
  reply: (name, time) => `${name}, ${time}`,
  unread: (count) => `${count} new`,
  kinds: {
    message: 'Message',
    question: 'Question',
    decision_request: 'Decision requested',
    assignment: 'Assignment',
    handoff: 'Handoff',
    response: 'Reply',
    decision: 'Decision',
    status: 'Status'
  },
  modes: { addressed: 'Addressed', round: 'Round' },
  involvement: { addressed: 'when addressed', manual: 'manual', disabled: 'disabled' },
  references: { epic: 'Epic', feature: 'Feature', ticket: 'Ticket', artifact: 'File' },
  states: { needs: 'needs you', archived: 'archived', invalid: 'Invalid file' },
  labels: {
    participants: 'Participants',
    mode: 'Mode',
    links: 'Related',
    open: 'Open',
    questions: 'Questions for you',
    folder: 'Folder'
  },
  unavailable: 'Inbox unavailable'
}
