import type { InteractionGrillingMessages } from '../de/interaction-grilling'

export const interactionGrilling: InteractionGrillingMessages = {
  round: 'Question round',
  progress: (done, total) => (total === undefined ? `${done} confirmed` : `${done} of ${total} confirmed`),
  overview: 'Overview',
  states: {
    open: 'Open',
    draft: 'Draft',
    confirmed: 'Confirmed',
    stale: 'Check again',
    skipped: 'Skipped'
  },
  stale: {
    reactivated: 'Branch active again',
    prerequisite_changed: 'Prerequisite changed',
    recommendation_changed: 'Recommendation changed'
  },
  steps: 'Questions',
  stepButton: (index, label) => `${index} · ${label}`,
  stepName: (label, state) => `${label}, ${state}`,
  why: 'Why this recommendation?',
  own: 'Own answer',
  ownEdit: 'Edit answer',
  ownValue: (text) => `Own answer: ${text}`,
  apply: 'Apply',
  cancel: 'Cancel',
  comment: 'Comment',
  commentOf: (question) => `Comment on ${question}`,
  commentValue: (text) => `Comment: ${text}`,
  done: 'Done',
  research: 'Ask for background',
  researchScope: 'Scope: this question only',
  researchSend: 'Send question',
  researchSent: 'Question sent',
  back: 'Back',
  skip: 'Skip',
  next: 'Next',
  review: 'Review answers',
  missing: 'Answer missing',
  open: 'Open',
  confirmed: 'Confirmed',
  none: 'None',
  edit: 'Change',
  check: 'Review',
  takeRecommended: 'Take recommendations',
  replaces: (count) => (count === 1 ? '1 answer will be replaced' : `${count} answers will be replaced`),
  replace: 'Replace'
}
