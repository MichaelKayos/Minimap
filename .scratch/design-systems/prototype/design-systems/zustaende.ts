// Zustände, Randfälle und Hinweis des Clickdummys Designsysteme (D1–D24).
export const states = {
  start: 'Designsystem mit Prototypen',
  vorschau: 'Auf alle übernehmen: Vorschau',
  notizen: 'Designsystem mit Rückmeldungen',
  geaendert: 'Prototyp: Designsystem geändert',
  tokens: 'Prototyp: Tokens warten',
  ohne: 'Prototyp ohne Designsystem',
  waehlen: 'Designsystem wählen',
  beschreibung: 'Aus Beschreibung (Neue Session)',
  ableiten: 'Aus dem Projekt ableiten',
  importieren: 'DESIGN.md importieren',
  duplizieren: 'Duplizieren',
  einrichten: 'Vorhandene DESIGN.md einrichten',
  idee: 'Ideenschritt mit Designsystem',
  loeschen: 'Löschen mit Umhängen'
}

export const edgeCases = {
  ungueltig: { label: 'Marketing: Tokens ungültig' },
  worktree: { label: 'Kundenportal: Im Worktree geändert' },
  verknuepft: { label: 'DESIGN.md im Wurzelordner verknüpft' },
  zugross: { label: 'Ideation: Designsystem zu groß' },
  lang: { label: 'Sehr langer Name' },
  leer: { label: 'Keine Designsysteme, keine Prototypen' },
  nurprototypen: { label: 'Erster Start: Prototypen ohne Designsystem' }
}

export const hint =
  'Links: Designsysteme mit Plus, darunter die Prototypen. Ein Klick öffnet einen Tab. Am Designsystem zeigt der Reiter „Prototypen“ „Auf alle übernehmen“ mit Vorschau; an einem Prototyp steht die Leiste „Designsystem“ über der Seite. Sessions und Zustellung sind simuliert.'
