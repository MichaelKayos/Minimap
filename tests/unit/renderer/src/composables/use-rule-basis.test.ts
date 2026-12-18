import { computed, effectScope, shallowRef } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { it, expect } from 'vitest'
import { fakeApi } from '../../../api-module'
import { ticket } from '@tests/unit/builders'
import { workflowRuns } from '@src/shared/contract/workflow-runs'
import { readCheckPlan } from '@src/shared/workflow/check-plan'
import { repeatInput, repeatOptions } from '@src/shared/workflow/repeat-check'
import { reviewDecision } from '@src/shared/workflow/review-decision'
import { useRuleBasis } from '@src/renderer/src/composables/use-rule-basis'

it('übernimmt nur das gemessene Ergebnis für die aktuelle Lesung und erhält den ursprünglichen Stand', async () => {
  const item = ticket({
    criteria: [{ label: 'Freigabe', checked: true, plan: readCheckPlan('standard · Freigabe · workflow:go@1')! }]
  })
  const previous = 'a'.repeat(40)
  const tree = shallowRef({ head: 'b'.repeat(40), uncommitted: [] })
  const results = computed(
    () => new Map([[0, { runId: 'one', input: repeatInput(item, 0, previous)!, outcome: 'passed' as const }]])
  )
  const hash = 'c'.repeat(64)
  const measure = (commit: string) => ({
    commit,
    environment: hash,
    requirement: hash,
    complete: true,
    required: ['definition'],
    inputs: [{ id: 'definition', hash }]
  })
  const api = fakeApi()
  api.answer(workflowRuns.basis, ({ head }) =>
    head.startsWith('b') ? { original: measure(previous), current: measure(head) } : null
  )
  const scope = effectScope()
  const apply = scope.run(() => useRuleBasis(results, () => tree.value))!
  const check = () => reviewDecision(item.criteria, tree.value, apply(repeatOptions(item, results.value.values())))
  expect(check().counts.verified).toBe(0)
  await flushPromises()
  expect(check().rows[0]?.evidence[0]).toMatchObject({ commit: previous, reuse: 'unchanged', status: 'current' })
  tree.value = { head: 'd'.repeat(40), uncommitted: [] }
  expect(check().counts.verified).toBe(0)
  await flushPromises()
  expect(check().counts.verified).toBe(0)
  scope.stop()
})
