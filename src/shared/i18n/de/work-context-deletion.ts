/** Endgültiges Löschen eines Arbeitsstands (M15, Ticket 72; Clickdummy Weg 10). */
const counted = (one: string, many: string) => (count: number) => (count === 1 ? `1 ${one}` : `${count} ${many}`)

export const workContextDeletion = {
  open: 'Endgültig löschen …',
  title: 'Endgültig löschen?',
  counts: {
    revisions: counted('Version', 'Versionen'),
    milestones: counted('Meilenstein', 'Meilensteine'),
    suggestions: counted('offener Vorschlag', 'offene Vorschläge'),
    links: counted('Verknüpfung', 'Verknüpfungen'),
    conflicts: counted('offener Konflikt', 'offene Konflikte'),
    drafts: counted('Entwurf', 'Entwürfe'),
    grants: counted('Freigabe', 'Freigaben'),
    sessions: counted('Session', 'Sessions'),
    derivations: counted('Ableitung', 'Ableitungen'),
    dependents: counted('abhängige Ableitung', 'abhängige Ableitungen')
  },
  consequence:
    'Alle lokalen Inhalte, Freigaben und Entwürfe dieses Arbeitsstands gehen verloren. Chats, Tickets, externe Dateien und Git-Verlauf bleiben bestehen.',
  archiveInstead: 'Stattdessen archivieren',
  cancel: 'Abbrechen',
  confirm: 'Endgültig löschen',
  /** Exportierte Dateien (67) bleiben liegen; ihr Entfernen ist ein eigener Schritt. */
  files: (count: number) =>
    count === 1 ? 'Diese exportierte Datei bleibt bestehen:' : `Diese ${count} exportierten Dateien bleiben bestehen:`,
  changed: 'Inzwischen geändert · Umfang neu geprüft',
  /** Die kurze lokale Erfolgsmeldung; der Name wird nirgends gespeichert (D45). */
  done: (name: string) => `„${name}“ wurde endgültig gelöscht.`,
  /** Ein offener Entwurf ging mit dem Stand, den ein anderes Fenster löschte (S-62); ohne Namen. */
  draftLost: 'Ungesicherter Entwurf verloren · Arbeitsstand gelöscht',
  /** Ein Verweis auf einen gelöschten Stand, ohne früheren Namen. */
  removed: 'Quelle gelöscht',
  /** Platzbedarf des Bestands auf dem Datenträger (S-60). */
  storage: 'Speicher',
  /** Nach einer Rücksicherung erneut angewendete Löschungen und Widerrufe (S-61); nur Zahlen. */
  restored: {
    state: 'Nach Rücksicherung erneut angewendet',
    contexts: (count: number) => (count === 1 ? '1 Stand gelöscht' : `${count} Stände gelöscht`),
    grants: (count: number) => (count === 1 ? '1 Freigabe widerrufen' : `${count} Freigaben widerrufen`)
  }
}
