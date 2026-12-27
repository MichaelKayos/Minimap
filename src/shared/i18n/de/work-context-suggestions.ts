/** Vorschläge und Beiträge der Agenten an einem Arbeitsstand (M15, Ticket 61; Clickdummy 06). */
export const workContextSuggestions = {
  heading: 'Vorschläge',
  /** Der Zustand eines Vorschlags als Wort. */
  states: { open: 'Offen', deciding: 'Wird entschieden', changed: 'Geändert', rejected: 'Abgelehnt' },
  /** Warum die Prüfung eine Entscheidung abwies, als Wort am Vorschlag. */
  refused: {
    revoked: 'Freigabe widerrufen',
    'read-only': 'Nur lesen',
    private: 'Privat',
    paused: 'Pausiert',
    closed: 'Abgeschlossen'
  } as Record<string, string>,
  label: (author: string) => `Vorschlag · ${author}`,
  kinds: { add: 'Neuer Eintrag', edit: 'Änderung', remove: 'Entfernen' },
  current: 'Aktuelle Fassung',
  empty: 'Leer',
  removed: 'Entfernt',
  reject: 'Ablehnen',
  accept: 'Annehmen',
  combine: 'Kombinieren',
  combination: 'Kombination',
  applyCombination: 'Kombination übernehmen',
  cancel: 'Abbrechen',
  undo: 'Rückgängig',
  decisions: (label: string) => `Entscheidung für ${label}`,
  /** Herkunft der heutigen Fassung eines Eintrags: Angabe des Agenten oder von Minimap erfasst. */
  origins: { agent: (author: string) => `Angabe von ${author}`, system: 'Von Minimap erfasst' },
  agent: 'Agent',
  /** Prüfergebnisse, die nur ein Agent angibt. */
  claimedTests: (count: number) => `${count} laut Agent`
}
