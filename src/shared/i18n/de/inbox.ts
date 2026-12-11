import { chatWrites } from './inbox-chat-writes'
import { delivery } from './inbox-delivery'

import { questions } from './inbox-questions'

export const inbox = {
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
  handoffHeadings: {
    goal: 'Ziel',
    source: 'Quelle',
    decisions: 'Entscheidungen',
    context: 'Kontext und getroffene Entscheidungen',
    artifacts: 'Geänderte Artefakte',
    questions: 'Offene Fragen',
    nextStep: 'Nächster Schritt'
  },
  title: 'Inbox',
  agents: 'Agenten',
  settings: 'Einstellungen',
  newChat: 'Neuer Chat',
  newAgent: 'Agent anlegen',
  filters: { needs: 'Braucht dich', unread: 'Ungelesen', all: 'Alle', archive: 'Archiv' },
  filterLabel: 'Filter',
  search: 'Chats durchsuchen',
  noMatches: 'Keine Treffer',
  noChats: 'Keine Chats',
  noSelection: 'Kein Chat gewählt',
  chats: 'Chats',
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
  permissionQuestion: 'Freigabe nötig. Erlaube den benötigten Zugriff in Claude Code und versuche es erneut.',
  unavailable: 'Inbox nicht lesbar'
}
