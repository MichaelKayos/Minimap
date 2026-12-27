/**
 * Der Baustein `adr` (agent-driven-interactions/53): Modellstand, Nachteil der gewählten Variante und der Abschnitt
 * des ADR-Entwurfs, den die App nach der Änderungsvorschau schreibt. Status immer als Wort.
 */
export const interactionAdr = {
  /** Der Modellstand, auf den sich die Entscheidung stützt: Fassung der Architekturseite und Quellstand. */
  model: (version: number, revision: string) => `Modell Version ${version} · Stand ${revision}`,
  noModel: 'Ohne Modell',
  cost: (text: string) => `Nachteil: ${text}`,
  revisitOpen: 'Offen',
  /** Ein Modell, das inzwischen eine neuere Fassung hat: Die Übernahme schreibt nichts. */
  modelChanged: 'Modell geändert, Entscheidung erneut prüfen',
  /** Der Abschnitt in der ADR-Datei; nur Text, den die App selbst schreibt. */
  record: {
    status: (version: number) => `Status: Entschieden · aus Version ${version}`,
    model: (version: number, revision: string) => `Modell: Version ${version} · Stand ${revision}`,
    noModel: 'Modell: keines genannt',
    options: 'Optionen',
    option: (label: string, cost: string) => `- **${label}**: ${cost}`,
    chosen: (label: string, cost: string) => `- **${label}** (gewählt): ${cost}`,
    decision: 'Entscheidung',
    cost: (text: string) => `Nachteil: ${text}`,
    reason: 'Begründung',
    revisit: 'Wiedervorlage',
    revisitOpen: 'Offen'
  }
}

export type InteractionAdrMessages = typeof interactionAdr
