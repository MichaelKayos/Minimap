/** Konkurrierende Fassungen eines Arbeitsstands vergleichen und entscheiden (M15, Ticket 55). */
export const workContextConflicts = {
  heading: 'Konflikte',
  /** Der Zustand eines Konflikts als Wort. */
  states: { open: 'Offen', changed: 'Geändert', deciding: 'Wird entschieden', rejected: 'Abgelehnt' },
  titleLabel: 'Name',
  base: 'Basis',
  own: 'Eigene Fassung',
  other: 'Andere Fassung',
  current: 'Aktuelle Fassung',
  differing: 'Abweichende Fassung',
  you: 'Du',
  origins: { user: 'Nutzer', agent: 'Agent', system: 'Minimap' },
  deleted: 'Gelöscht',
  empty: 'Leer',
  loading: 'Wird geladen',
  keep: 'Behalten',
  take: 'Übernehmen',
  choose: (version: string) => `${version} wählen`,
  combine: 'Kombinieren',
  combination: 'Kombination',
  applyCombination: 'Kombination übernehmen',
  cancel: 'Abbrechen',
  recompare: 'Neu vergleichen',
  undo: 'Rückgängig',
  decisions: (label: string) => `Entscheidung für ${label}`
}
