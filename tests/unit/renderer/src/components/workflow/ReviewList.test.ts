import { absolutePath } from '@src/shared/brands'
import { git } from '@src/shared/contract/git'
import { workflow } from '@src/shared/contract/workflow'
import { sid } from '@tests/fakes/session-id'
import { startWorkflow } from '@src/shared/workflows/engine'
import { graph, ok } from '@tests/unit/shared/workflows/engine/graph.testutil'
import { readCheckPlan } from '@src/shared/workflow/check-plan'
import { repeatInput } from '@src/shared/workflow/repeat-check'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { it, expect, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import FeatureList from '@src/renderer/src/components/workflow/FeatureList.vue'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useViewStore } from '@src/renderer/src/stores/view'
import { ticket, openBoard, config } from './workflow-fixture'
import { feature } from '@tests/unit/builders'

let close: () => void
afterEach(() => close?.())
function show() {
  const { wrapper, pinia, api } = mountWithApp(FeatureList, { attach: true })
  close = () => wrapper.unmount()
  const first = ticket('02', { stage: 'verify', criteria: [{ checked: true, label: 'a' }] })
  const second = ticket('03', { feature: 'beta', status: 'ready-for-human', title: 'Zuerst' })
  const board = openBoard({ tickets: [first, second], features: [feature(), feature({ id: 'beta', title: 'Beta' })] })
  board.snapshot = { ...board.snapshot!, reviewSince: { [first.path]: 2000, [second.path]: 1000 } }
  useWorkflowNavigationStore().showFeatures()
  return { wrapper, board, pinia, api, second }
}
it('öffnet die älteste Karte direkt und stellt Fokus und Listenposition bei der Rückkehr wieder her', async () => {
  const { wrapper, pinia, api, second } = show()
  await flushPromises()
  const rows = wrapper.findAll('.review-row')
  expect(rows).toHaveLength(2)
  expect(rows[0]!.text()).toContain('Beta')
  expect(rows[0]!.get('time').attributes('title')).toBeTruthy()
  expect(rows[1]!.text()).toContain('1 von 1')
  expect(rows[1]!.text()).toContain('ohne Beleg')
  expect(rows[1]!.text()).toContain('Kein Worktree')
  wrapper.get('.body').element.scrollTop = 128
  await rows[0]!.trigger('click')
  expect(useViewStore().view).toEqual({ kind: 'review', path: second.path })
  wrapper.unmount()
  useWorkflowNavigationStore().showFeatures()
  const mounted = mountWithApp(FeatureList, { attach: true, pinia, api })
  close = () => mounted.wrapper.unmount()
  await flushPromises()
  expect(mounted.wrapper.get('.body').element.scrollTop).toBe(128)
  expect(document.activeElement).toBe(mounted.wrapper.get('.review-row').element)
})
it('klappt ein, meldet eine leere Liste und verschwindet ohne Prüfspalte', async () => {
  const { wrapper, board } = show()
  await flushPromises()
  const head = wrapper.get('#section-review button')
  await head.trigger('click')
  expect(head.attributes('aria-expanded')).toBe('false')
  await head.trigger('click')
  board.snapshot = { ...board.snapshot!, tickets: [] }
  await flushPromises()
  expect(wrapper.text()).toContain('Nichts zu prüfen')
  board.config = { ...config, columns: config.columns.filter((c) => c.id !== 'verify') }
  await flushPromises()
  expect(wrapper.find('#section-review').exists()).toBe(false)
})

it('zeigt den aktuellen Workflowbeleg und filtert bei einer unabhängigen Rückgabe neu', async () => {
  const { board, api, wrapper } = show()
  const head = 'a'.repeat(40)
  const first = ticket('02', {
    stage: 'verify',
    hash: 'test',
    criteria: [{ checked: true, label: 'Farbe', plan: readCheckPlan('standard · Blau · workflow:example@v1')! }]
  })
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
  api.answer(git.fileReview, () => null)
  api.answer(workflow.reviewNotes, () => ({ notes: [], journal: [] }))
  api.answer(workflow.assignment, () => ({ original: null, current: null }))
  api.answer(workflow.extraChoices, () => [])
  api.answer(workflow.independentReview, () => ({ enabled: false, head: null, state: 'idle', report: null }))
  board.snapshot = { ...board.snapshot!, tickets: [first] }
  useWorktreesStore().worktrees = [
    {
      path: '/w',
      owner: { kind: 'ticket', feature: 'alpha', number: '02' },
      base: 'main',
      branch: 'neu',
      state: null,
      since: 10
    }
  ]
  const definition = { ...graph([], ['s|e']), version: 'v1' }
  const { state } = ok(startWorkflow(definition, 'run'))
  const approved = { id: 'example', version: 'v1', file: 'example.json', permissions: [] }
  useWorkflowRunsStore().items = [
    {
      usage: [],
      run: {
        runId: 'run',
        definition,
        approved,
        review: repeatInput(first, 0, head)!,
        checkpoints: [{ sequence: 1, kind: 'start', at: 10, issued: [], state }]
      }
    }
  ]
  await flushPromises()
  expect.soft(wrapper.get('.review-row').text()).toContain('aktuell')
  await wrapper.get('.series-entry button').trigger('click')
  const field = document.querySelector<HTMLSelectElement>('select[name="scope"]')!
  field.value = 'ready'
  field.dispatchEvent(new Event('change', { bubbles: true }))
  await flushPromises()
  const preview = () => document.querySelector('.series-preview')?.textContent
  expect(preview()).toContain('1 Ticket')
  api.answer(workflow.independentReview, () => ({
    enabled: true,
    head,
    state: 'complete',
    report: {
      sessionId: sid('00000000-0000-4000-8000-000000000001'),
      revision: 'd'.repeat(64),
      observations: ['Farbe'],
      unchecked: [],
      verdict: { date: '2026-12-15', verdict: 'return', reason: 'Rot' }
    }
  }))
  api.emitEvent('ticket.review-changed', { environment: absolutePath('/demo'), ticket: first.path })
  await flushPromises()
  expect(preview()).toContain('Keine passenden Tickets')
})
