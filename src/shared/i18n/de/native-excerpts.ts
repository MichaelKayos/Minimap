/** Arbeitsstand aus Gesprächsauszügen eines Chats (M15, Ticket 59; Clickdummy „Aus Chat erstellen“). */
export const nativeExcerpts = {
  title: 'Arbeitsstand aus Chat',
  choose: 'Auszüge wählen',
  user: 'Du',
  assistant: 'Agent',
  none: 'Noch keine Nachrichten',
  selected: (count: number) => `${count} ausgewählt`,
  review: 'Entwurf prüfen',
  back: 'Zurück',
  cancel: 'Abbrechen',
  name: 'Name',
  goal: 'Ziel und Beschreibung',
  create: 'Anlegen',
  created: (title: string) => `${title} angelegt`,
  open: 'Öffnen',
  handoff: 'Mit anderem Agenten fortsetzen',
  close: 'Schließen',
  failed: 'Nicht angelegt. Auswahl und Entwurf bleiben erhalten.'
}
