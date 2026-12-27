/** Die Aufgabenarten aus Ticket 39 im Baustein `quiz`: Zuordnung, Reihenfolge, Lückentext und Bildmarkierung. */
import type { InteractionQuizKindsMessages } from '../de/interaction-quiz-kinds'

export const interactionQuizKinds: InteractionQuizKindsMessages = {
  unassigned: 'Not matched',
  order: 'Order',
  gap: (index: number) => `Gap ${index}`,
  regions: 'Areas in the image',
  imageLoading: 'Loading image',
  imageMissing: 'Image unavailable'
}
