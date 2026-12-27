export const inboxExchange = {
  heading: 'Austausch und globale Vorlagen',
  action: 'Aktion',
  kinds: {
    markdown: 'Markdown exportieren',
    folder: 'Ordner exportieren',
    import: 'Ordner als Historie importieren',
    share: 'Profil als globale Vorlage speichern',
    activate: 'Vorlage für diesen Ordner aktivieren'
  },
  folder: 'Projektpfad des Ordners',
  file: 'Projektpfad der Markdown-Datei',
  conversation: 'Unterhaltung',
  profile: 'Lokales Profil',
  template: 'Globale Vorlage',
  choose: 'Auswählen …',
  empty: 'Keine Einträge',
  preview: 'Vorschau',
  cancel: 'Abbrechen',
  confirm: 'Übernehmen',
  conflict: 'ID bereits vorhanden · Sicherung und Import als Kopie',
  history: 'Lokale Sicherung · Archiv ohne Aktivierung',
  limited: 'Kein automatischer Start · Nur lesen · Kontakt mit mir',
  done: 'Abgeschlossen',
  messages: (n: number) => (n === 1 ? '1 Nachricht' : n + ' Nachrichten'),
  errors: {
    outside: 'Kein sicherer Projektpfad',
    invalid: 'Ungültige oder nicht unterstützte Daten',
    exists: 'Ziel bereits vorhanden',
    stale: 'Vorschau veraltet',
    unavailable: 'Inbox nicht verfügbar',
    failed: 'Austausch fehlgeschlagen',
    'too-large': 'Austausch zu groß'
  }
}
