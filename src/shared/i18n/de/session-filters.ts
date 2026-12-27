/**
 * Filtern und Gruppieren der Sessions (app-rahmen/72–74): das Menü „Filtern“ der Seitenleiste,
 * der Chip „Filter aktiv: …“, die Zeile der Seite Sessions und „Gruppieren“ der Listen.
 */
export const sessionFilters = {
  filters: 'Filtern',
  filtered: 'Filter aktiv',
  /** Der Name des Knopfs „Filtern“; mit gesetztem Filter steht „Filter aktiv“ dahinter. */
  button: (active: boolean): string => (active ? 'Filtern, Filter aktiv' : 'Filtern'),
  /** Chip und Zeile der Seite: „Filter aktiv: …“ mit den gesetzten Werten in der Reihenfolge des Menüs. */
  activeLine: (values: readonly string[]) => `Filter aktiv: ${values.join(', ')}`,
  provider: 'Anbieter',
  account: 'Konto',
  accountNumber: (number: number) => `Konto ${number}`,
  accountUnknown: 'Konto unbekannt',
  kind: 'Art',
  state: 'Status',
  all: 'Alle',
  group: 'Gruppieren',
  original: 'Standard',
  display: 'Anzeige',
  grouped: 'Gruppiert',
  flat: 'Ohne Gruppierung',
  clear: 'Filter löschen',
  noMatches: 'Keine Session passt zu den Filtern.'
}

export type SessionFiltersMessages = typeof sessionFilters
