import { afterEach, it, expect, vi } from 'vitest'
import { defineComponent } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { workflow } from '@src/shared/contract/workflow'
import { readCheckPlan } from '@src/shared/workflow/check-plan'
import { useReviewOverview } from '@src/renderer/src/composables/use-review-overview'
import { useReviewActionsStore } from '@src/renderer/src/stores/review-actions'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useIndependentReviewStore } from '@src/renderer/src/stores/independent-review'
import { git } from '@src/shared/contract/git'
import { ticket, openBoard } from './workflow-fixture'
import QuickUndo from '@src/renderer/src/components/workflow/QuickUndo.vue'
import ReviewActions from '@src/renderer/src/components/workflow/ReviewActions.vue'
let close: () => void
afterEach(() => {
  close?.()
  vi.useRealTimers()
})
async function show(human = false) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  const head = 'b'.repeat(40)
  const criterion = { checked: true, label: 'Farbe', plan: readCheckPlan('standard · Blau · workflow:check@v1') }
  const item = ticket('02', { stage: 'verify', criteria: [criterion] })
  const other = ticket('03', { stage: 'verify' })
  const api = createFakeApi()
  api.answer(workflow.reviewNotes, () => ({ notes: [], journal: [] }))
  api.answer(workflow.quickAccept, () => ({
    ticket: { ...item, status: 'resolved' },
    token: crypto.randomUUID(),
    expiresAt: Date.now() + 15000
  }))
  api.answer(workflow.undoQuick, () => ({ ticket: item }))
  api.answer(git.worktreeDetails, () => ({
    ok: true,
    locked: false,
    head,
    ahead: 1,
    behind: 0,
    commits: [],
    files: [],
    fileCount: 0,
    uncommitted: []
  }))
  api.answer(workflow.extraChoices, () => [])
  const host = defineComponent({
    components: { QuickUndo, ReviewActions },
    props: { other: Boolean },
    setup() {
      const check = {
        source: human ? ('human' as const) : ('automation' as const),
        text: 'ok',
        outcome: 'passed' as const,
        commit: head,
        runId: 'one'
      }
      const { changes, notes, extras, model } = useReviewOverview(
        { ticket: item, options: { checks: new Map([[criterion, [check]]]) } },
        () => false
      )
      return { changes, notes, extras, model, item }
    },
    template:
      '<QuickUndo/><ReviewActions v-if="!other" :changes="changes" :decision="model.decision" :ticket="item" :notes="notes" :extras="extras" tab="overview"/>'
  })
  const { wrapper: w } = mountWithApp(host, { api, attach: true })
  close = () => w.unmount()
  const board = openBoard({ tickets: [item, other] })
  useIndependentReviewStore().state = { enabled: false, state: 'idle', report: null, head: null }
  useWorktreesStore().worktrees = [
    {
      path: '/wt',
      owner: { kind: 'ticket', feature: 'alpha', number: '02' },
      base: 'main',
      branch: 'neu',
      state: null,
      since: 10
    }
  ]
  await flushPromises()
  await w.get('.accept-ticket').trigger('click')
  await flushPromises()
  return { w, board, api, store: useReviewActionsStore() }
}
it.each([14, 16])('bietet die letzte Schnellabnahme nach Ticketwechsel für 15 Sekunden an (%i)', async (seconds) => {
  const { w, api, store } = await show()
  expect(api.workflow.quickAccept).toHaveBeenCalledOnce()
  expect(w.find('dialog').exists()).toBe(false)
  await w.setProps({ other: true })
  await vi.advanceTimersByTimeAsync(seconds * 1000)
  expect(w.find('.undo-quick').exists()).toBe(seconds === 14)
  if (seconds === 14) {
    await w.get('.undo-quick').trigger('click')
    await flushPromises()
    expect(store.receipts.size).toBe(0)
    expect(api.workflow.undoQuick).toHaveBeenCalledOnce()
  }
})
it('behält bei manueller Bestätigung den Dialog mit Abbrechen als Fokus', async () => {
  const { w, api } = await show(true)
  expect(api.workflow.quickAccept).not.toHaveBeenCalled()
  expect(w.get('.decision-body').text()).toContain('1 von 1')
  expect(document.activeElement).toBe(w.get('.cancel-decision').element)
})
it('meldet eine konkurrierende Änderung, ohne den Beleg zu löschen', async () => {
  const { w, api, store } = await show()
  api.answer(workflow.undoQuick, () => ({ reason: 'changed' }))
  await w.get('.undo-quick').trigger('click')
  await flushPromises()
  expect(w.get('[role=alert]').text()).toContain('geändert')
  expect(store.receipts.size).toBe(1)
})
