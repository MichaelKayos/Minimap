import { chatWrites } from './inbox-chat-writes'

export const inbox = {
  chatWrites,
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
  unavailable: 'Inbox nicht lesbar'
}
