/**
 * Entscheidungsmatrix und Sammelreview (agent-driven-interactions/44): berechnete Rangfolge, persönliche Wahl und
 * Entscheidung je Vorschlag, Status immer als Wort.
 */
export const interactionReview = {
  matrix: {
    weights: 'Gewichte',
    /** Ein geändertes Gewicht neben dem des Agenten. */
    changed: (value: number, original: number) => `${value} statt ${original}`,
    agentWeights: 'Wie vorgeschlagen',
    ranking: 'Berechnete Rangfolge',
    variant: 'Alternative',
    score: 'Ergebnis',
    /** Ohne positives Gewicht gibt es keine Rangfolge. */
    unranked: 'Ohne Rangfolge',
    choice: 'Meine Wahl',
    place: (rank: number, total: number) => `Platz ${rank} von ${total}`,
    /** Der Platz einer Variante mit ihrem angezeigten Ergebnis. */
    placed: (place: string, score: string) => `${place} · ${score}`
  },
  batch: {
    suggestions: 'Vorschläge',
    action: { accept: 'Übernehmen', defer: 'Zurückstellen', reject: 'Verwerfen', open: 'Offen' },
    order: 'Reihenfolge',
    given: 'Wie vorgeschlagen',
    openFirst: 'Offene zuerst',
    progress: (decided: number, total: number) => `${decided} von ${total} eingeordnet`,
    /** Eine Entscheidung mit der Zahl der Vorschläge, etwa in der Vorschau. */
    counted: (word: string, count: number) => `${word} ${count}`
  }
}

export type InteractionReviewMessages = typeof interactionReview
