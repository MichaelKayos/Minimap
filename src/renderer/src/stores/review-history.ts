import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { api } from '../app/api'
import type { ReviewHistory, ReviewHistoryReply } from '../../../shared/workflow/review-history'

export const useReviewHistoryStore = defineStore('review-history', () => {
  const state = shallowRef<ReviewHistory | null>()
  /** Warum der Rückblick fehlt: nicht lesbar oder ausgeschaltet, aber noch nicht gelöscht. */
  const problem = shallowRef<'unavailable' | 'not-deleted'>()
  function take(reply: ReviewHistoryReply | null | undefined) {
    const known = reply && !('reason' in reply) ? reply : null
    problem.value = known ? undefined : reply && 'reason' in reply ? reply.reason : 'unavailable'
    state.value = known
  }
  const saving = ref(false)
  let generation = 0
  async function refresh() {
    if (saving.value) return
    const token = ++generation
    const next = await api.workflow.reviewHistory().catch(() => null)
    if (token === generation) take(next)
  }
  async function set(enabled: boolean) {
    if (saving.value) return
    generation++
    saving.value = true
    try {
      take(await api.workflow.setReviewHistory(enabled))
    } catch {
      take(null)
    } finally {
      saving.value = false
    }
  }
  return { state, problem, saving, refresh, set }
})
