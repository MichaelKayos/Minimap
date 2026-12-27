import type { InteractionReviewMessages } from '../de/interaction-review'

export const interactionReview: InteractionReviewMessages = {
  matrix: {
    weights: 'Weights',
    changed: (value, original) => `${value} instead of ${original}`,
    agentWeights: 'As proposed',
    ranking: 'Calculated ranking',
    variant: 'Alternative',
    score: 'Score',
    unranked: 'No ranking',
    choice: 'My choice',
    place: (rank, total) => `Rank ${rank} of ${total}`,
    placed: (place, score) => `${place} · ${score}`
  },
  batch: {
    suggestions: 'Suggestions',
    action: { accept: 'Accept', defer: 'Defer', reject: 'Reject', open: 'Open' },
    order: 'Order',
    given: 'As proposed',
    openFirst: 'Open first',
    progress: (decided, total) => `${decided} of ${total} sorted`,
    counted: (word, count) => `${word} ${count}`
  }
}
