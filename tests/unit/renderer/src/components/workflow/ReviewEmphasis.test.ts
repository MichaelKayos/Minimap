import { flushPromises } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { workflow } from '@src/shared/contract/workflow'
import { readCheckPlan } from '@src/shared/workflow/check-plan'
import { sessionIdFrom } from '@src/shared/brands'
import type { ReviewOverview } from '@src/shared/workflow/review-overview'
import type { RepeatChecks } from '@src/renderer/src/composables/use-repeat-checks'
import TicketReview from '@src/renderer/src/components/workflow/TicketReview.vue'
import ReviewCriteria from '@src/renderer/src/components/workflow/ReviewCriteria.vue'
import { openBoard, ticket } from './workflow-fixture'

let close: () => void
afterEach(() => close?.())

function api() {
  const fake = createFakeApi()
  fake.answer(workflow.assignment, () => ({ original: null, current: null }))
  fake.answer(workflow.independentReview, () => ({
    enabled: true,
    head: null,
    state: 'complete',
    report: {
      sessionId: sessionIdFrom('00000000-0000-4000-8000-000000000001')!,
      revision: 'a'.repeat(64),
      observations: ['Dialog sichtbar'],
      unchecked: [],
      verdict: { date: '2026-12-15', verdict: 'return', reason: 'Fehler' }
    }
  }))
  return fake
}

async function emphasis(stage: string) {
  const item = ticket('02', { stage, criteria: [{ label: 'Suche', checked: true }] })
  const { wrapper } = mountWithApp(TicketReview, {
    api: api(),
    props: { ticket: item },
    slots: { actions: '<button type="button" class="decide">Entscheidung</button>' }
  })
  close = () => wrapper.unmount()
  openBoard({ tickets: [item] })
  await flushPromises()
  return wrapper
}

it('überlässt die Hervorhebung bei empfohlener Rückgabe in der Prüfspalte dem Zurückgeben', async () => {
  const wrapper = await emphasis('verify')
  expect(wrapper.text()).toContain('Unabhängige Review empfiehlt Rückgabe')
  expect(wrapper.findAll('.finding .primary')).toHaveLength(0)
})

it('hebt ohne sichtbare Entscheidung außerhalb der Prüfspalte den ersten Befund hervor (Q53)', async () => {
  const wrapper = await emphasis('build')
  expect(wrapper.findAll('.finding .primary').map((button) => button.text())).toEqual(['Review ansehen'])
})

it('erreicht die Prüfaktionen aller Kriterien über einen Tabstopp und die Pfeiltasten (Q54)', async () => {
  const plan = readCheckPlan('standard · Erwartung · workflow:dialog@v1')!
  const rows = [0, 1].map((index) => ({
    index,
    criterion: { label: 'Kriterium ' + index, checked: false, plan },
    evidence: [],
    verdict: 'attention',
    reasons: ['open']
  })) as unknown as ReviewOverview['open']
  const repeats = {
    head: 'a'.repeat(40),
    errors: new Map(),
    running: () => false,
    open: () => undefined,
    repeat: () => undefined,
    compare: () => undefined
  } as unknown as RepeatChecks
  const { wrapper } = mountWithApp(ReviewCriteria, { attach: true, props: { rows, repeats } })
  close = () => wrapper.unmount()
  await flushPromises()
  const buttons = wrapper.findAll<HTMLButtonElement>('.check-actions button')
  expect(buttons).toHaveLength(4)
  expect(buttons.map((button) => button.element.tabIndex)).toEqual([0, -1, -1, -1])
  buttons[0]!.element.focus()
  await buttons[0]!.trigger('keydown', { key: 'ArrowDown' })
  expect(document.activeElement).toBe(buttons[1]!.element)
  await flushPromises()
  expect(buttons.map((button) => button.element.tabIndex)).toEqual([-1, 0, -1, -1])
  await buttons[1]!.trigger('keydown', { key: 'End' })
  expect(document.activeElement).toBe(buttons[3]!.element)
})
