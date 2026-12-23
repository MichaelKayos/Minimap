/** Die Stilauswahl im App-Rahmen (agent-driven-interactions/47): Richtungen, Eigenschaften und Beispieldaten. */
export const interactionStyle = {
  directions: 'Grundrichtung',
  direction: 'Richtung',
  properties: { layout: 'Aufbau', palette: 'Farbwelt', typeface: 'Schrift', density: 'Abstände' },
  values: {
    layout: { dashboard: 'Dashboard', editorial: 'Magazin', ledger: 'Tabelle' },
    palette: { ink: 'Tinte', paper: 'Papier', mint: 'Minze' },
    typeface: { sans: 'Sans Serif', serif: 'Serif', mono: 'Monospace' },
    density: { normal: 'Normal', airy: 'Luftig', compact: 'Kompakt' }
  },
  /** Der Schalter einer Eigenschaft: fixieren oder lösen; der Zustand steht als Wort daneben. */
  lock: 'Fixieren',
  unlock: 'Lösen',
  lockName: (name: string) => `${name} fixieren`,
  locked: 'Fixiert',
  free: 'Frei',
  lockedValue: (value: string) => `${value} (fixiert)`,
  variant: 'Weitere Variante',
  allLocked: 'Alle Eigenschaften fixiert',
  reset: 'Zurücksetzen',
  pin: 'Stand merken',
  unpin: 'Vergleich beenden',
  /** Über den Beispielen: was sie zeigen. */
  preview: (label: string) => `Vorschau · ${label}`,
  draft: (label: string) => `Entwurf · ${label}`,
  pinned: (label: string) => `Gemerkt · ${label}`,
  same: 'Keine Unterschiede',
  differs: (names: readonly string[]) => `Anders: ${names.join(', ')}`,
  target: 'Bezug',
  targets: { page: 'Seite', heading: 'Überschrift', chart: 'Diagramm', figures: 'Zahlen' },
  comment: 'Kommentar',
  commentOn: (target: string) => `Kommentar zu ${target}`,
  /** Die lokalen Beispieldaten, in jeder Richtung dieselben. */
  sample: {
    brand: 'Atlas',
    period: 'Produktteam · KW 50',
    total: 'Rückmeldungen',
    rows: { import: 'Import', date: 'Datum', keyboard: 'Tastatur', export: 'Export' }
  }
}

export type InteractionStyleMessages = typeof interactionStyle
