import { searchTools } from './inbox-search'
import { view } from './inbox-view'
import { chatWrites } from './inbox-chat-writes'
import { delivery } from './inbox-delivery'

import { questions } from './inbox-questions'

export const inbox = {
  searchTools,
  view,
  chatWrites,
  delivery,
  transcript: {
    open: 'Verlauf ansehen',
    title: 'Verlauf',
    attempt: (name: string, count: number) => `${name} · Versuch ${count}`,
    session: (id: string, name: string) => `Session ${id} · ${name} · nur lesen`,
    roles: { user: 'user', assistant: 'assistant' },
    tool: (name: string) => `assistant · ${name}`,
    back: 'Zurück',
    loading: 'Verlauf wird geladen …',
    empty: 'Kein Verlauf',
    unavailable: 'Verlauf nicht verfügbar'
  },
  questions,
  title: 'Inbox',
  agents: 'Agenten',
  newChat: 'Neue Unterhaltung',
  newAgent: 'Agent anlegen',
  filters: {
    running: 'In Arbeit',
    failed: 'Fehlgeschlagen',
    later: 'Vertagt',
    halted: 'Angehalten',
    needs: 'Braucht dich',
    unread: 'Ungelesen',
    all: 'Alle',
    archive: 'Archiv'
  },
  filterLabel: 'Filter',
  search: 'Nachrichten durchsuchen',
  noMatches: 'Keine Treffer',
  noChats: 'Keine Unterhaltungen',
  noSelection: 'Keine Unterhaltung ausgewählt',
  chats: 'Unterhaltungen',
  back: 'Zurück zur Liste',
  details: 'Details',
  closeDetails: 'Details schließen',
  menu: 'Weitere Aktionen',
  owner: 'Du',
  you: 'dich',
  recipients: (names: string) => `an ${names}`,
  reply: (name: string, time: string) => `${name}, ${time}`,
  unread: (count: number) => `${count} neu`,
  kinds: {
    message: 'Nachricht',
    question: 'Frage',
    decision_request: 'Entscheidung angefragt',
    assignment: 'Auftrag',
    handoff: 'Übergabe',
    response: 'Antwort',
    decision: 'Entscheidung',
    status: 'Status'
  },
  modes: { addressed: 'Adressiert', round: 'Runde' },
  involvement: { addressed: 'bei Adressierung', manual: 'manuell', disabled: 'deaktiviert' },
  references: { epic: 'Epic', feature: 'Feature', ticket: 'Ticket', artifact: 'Datei' },
  states: { needs: 'braucht dich', archived: 'archiviert', invalid: 'Datei ungültig' },
  labels: {
    participants: 'Teilnehmer',
    mode: 'Modus',
    links: 'Verknüpft',
    open: 'Offen',
    questions: 'Fragen an dich',
    folder: 'Ordner'
  },
  unavailable: 'Inbox nicht lesbar'
}
