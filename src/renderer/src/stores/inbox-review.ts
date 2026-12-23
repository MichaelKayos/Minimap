/**
 * Rückfragen aus dem Prüfchat senden und verwerfen über die Kanäle der Inbox (erweiterungen/27): Ein Composable
 * schreibt nicht selbst (architecture/77), darum gehen die Schreiber der Fähigkeit `review-threads` über diesen Store.
 * Ein Kanal, der wirft (Inbox aus), gibt `undefined`.
 */
import { defineStore } from 'pinia'
import type { ReviewQuestion } from '../../../shared/workflow/review-thread'
import { api } from '../app/api'

export const useInboxReviewStore = defineStore('inbox-review', () => ({
  ask: (question: ReviewQuestion) => api.inbox.askReview(question).catch(() => undefined),
  discard: (input: { path: string; requestId: string }) => api.inbox.discardReview(input).catch(() => undefined)
}))
