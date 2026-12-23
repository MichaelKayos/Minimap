import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { IndependentState } from '../../../shared/workflow/independent-review'
import type { Ticket } from '../../../shared/workflow/model'
import { useWorkflowWritesStore } from './workflow-writes'
import { api } from '../app/api'
import { useEnvironmentStore } from './environment'

export const useIndependentReviewStore = defineStore('independent-review', () => {
  const environments = useEnvironmentStore()
  /**
   * Hört auf `ticket.review-changed` dieser Umgebung (architecture/135); `handler` bekommt das Ticket, leer heißt:
   * jedes Ticket.
   */
  function onChanged(handler: (ticket: string) => void): () => void {
    return api.events.on('ticket.review-changed', ({ payload }) => {
      const own = environments.environment?.path
      if (!own || payload.environment === own) handler(payload.ticket ?? '')
    })
  }
  const state = shallowRef<IndependentState>()
  const busy = ref(false)
  const failed = ref(false)
  const writes = useWorkflowWritesStore()
  const adoptionFailed = ref(false)
  async function adopt({ path, hash }: Ticket) {
    const current = state.value
    if (busy.value || current?.state !== 'complete' || !current.report || writes.isBusy(path)) return
    const { revision, sessionId } = current.report
    busy.value = true
    adoptionFailed.value = false
    try {
      const reply = await api.workflow.adoptReview({ path, hash, revision, sessionId })
      if (reply.kind === 'saved') writes.replaceTicket(reply.ticket)
      else if (state.value === current) adoptionFailed.value = true
    } catch {
      if (state.value === current) adoptionFailed.value = true
    } finally {
      busy.value = false
    }
  }
  let latest = 0
  function follow(path: string) {
    adoptionFailed.value = false
    state.value = undefined
    failed.value = false
    const refresh = async () => {
      const request = ++latest
      const next = await api.workflow.independentReview(path).catch(() => undefined)
      if (latest === request) state.value = next
    }
    const stop = onChanged((changed) => {
      if (!changed || changed === path) void refresh()
    })
    void refresh()
    return () => {
      latest++
      stop()
    }
  }
  async function toggle() {
    if (busy.value || !state.value) return
    busy.value = true
    try {
      const current = state.value
      const result = await api.workflow.setIndependentReview(!current.enabled)
      failed.value = 'reason' in result
      if (state.value === current && !('reason' in result)) state.value = { ...current, enabled: result.enabled }
    } catch {
      failed.value = true
    } finally {
      busy.value = false
    }
  }
  return { state, busy, failed, follow, toggle, adopt, adoptionFailed, onChanged }
})
