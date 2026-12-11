import type { inbox as German } from '../de/inbox'

import { chatWrites } from './inbox-chat-writes'
import { delivery } from './inbox-delivery'

import { questions } from './inbox-questions'

export const inbox: typeof German = {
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
  handoffHeadings: {
    goal: 'Goal',
    source: 'Source',
    decisions: 'Decisions',
    context: 'Context and decisions',
    artifacts: 'Changed artifacts',
    questions: 'Open questions',
    nextStep: 'Next step'
  },
  title: 'Inbox',
  agents: 'Agents',
  settings: 'Settings',
  newChat: 'New chat',
  newAgent: 'Create agent',
  filters: { needs: 'Needs you', unread: 'Unread', all: 'All', archive: 'Archive' },
  filterLabel: 'Filter',
  search: 'Search chats',
  noMatches: 'No matches',
  noChats: 'No chats',
  noSelection: 'No chat selected',
  chats: 'Chats',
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
  permissionQuestion: 'Approval needed. Allow the required access in Claude Code and try again.',
  unavailable: 'Inbox unavailable'
}
