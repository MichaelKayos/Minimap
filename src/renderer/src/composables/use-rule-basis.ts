import { watch, shallowRef, type ComputedRef } from 'vue'
import type { BasisPair, EvidenceBasis } from '../../../shared/workflow/evidence-basis'
import type { Repetition } from '../../../shared/workflow/repeat-check'
import type { ReviewOptions } from '../../../shared/workflow/review-overview'
import { api } from '../app/api'

export function useRuleBasis(
  results: ComputedRef<Map<number, Repetition>>,
  details: () => EvidenceBasis['tree'] | undefined
) {
  const measurements = shallowRef(new Map<string, BasisPair>())
  watch(
    [results, details] as const,
    async ([entries, tree], _, cleanup) => {
      let live = true
      cleanup(() => {
        live = false
      })
      measurements.value = new Map()
      if (!tree?.head || !tree.uncommitted) return
      const seen = new Set<string>()
      const next = new Map<string, BasisPair>()
      for (const { outcome, input, runId } of entries.values()) {
        if (outcome !== 'passed' || seen.has(runId) || (!tree.uncommitted.length && tree.head === input.head)) continue
        seen.add(runId)
        const pair = await api.workflowRuns.basis({ runId, head: tree.head }).catch(() => null)
        if (!live) return
        if (pair) next.set(runId, pair)
      }
      if (next.size) measurements.value = next
    },
    { immediate: true, flush: 'sync' }
  )
  return (result: ReviewOptions) => {
    const tree = details()
    if (!tree || !measurements.value.size) return result
    const bases = new Map(result.bases)
    for (const [criterion, checks] of result.checks ?? [])
      for (const check of checks) {
        const pair = check.runId && measurements.value.get(check.runId)
        if (pair && check.source === 'automation') bases.set(check, { criterion, tree, ...pair })
      }
    return { ...result, bases }
  }
}
