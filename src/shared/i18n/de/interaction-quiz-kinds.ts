/** Die Aufgabenarten aus Ticket 39 im Baustein `quiz`: Zuordnung, Reihenfolge, Lückentext und Bildmarkierung. */
export const interactionQuizKinds = {
  unassigned: 'Nicht zugeordnet',
  order: 'Reihenfolge',
  gap: (index: number) => `Lücke ${index}`,
  regions: 'Bereiche im Bild',
  imageLoading: 'Bild wird geladen',
  imageMissing: 'Bild nicht verfügbar'
}

export type InteractionQuizKindsMessages = typeof interactionQuizKinds
