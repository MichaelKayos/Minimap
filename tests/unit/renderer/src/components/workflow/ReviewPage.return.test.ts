import { flushPromises } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { workflow } from '@src/shared/contract/workflow'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useReviewReturnStore } from '@src/renderer/src/stores/work-context-review-return'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import ReviewPage from '@src/renderer/src/components/workflow/ReviewPage.vue'
import { openBoard, ticket } from './workflow-fixture'

// Rückweg der Prüfseite zum Arbeitsstand (M15, Ticket 76): nur mit Ursprung aus dem Reiter „Reviews“.

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const item = ticket('02', { stage: 'verify', criteria: [{ label: 'Suche', checked: false }] })
let close: () => void
afterEach(() => close?.())

function mountPage() {
  const api = createFakeApi()
  api.answer(workflow.independentReview, () => ({ enabled: false, head: null, state: 'idle', report: null }))
  const { wrapper } = mountWithApp(ReviewPage, { api })
  close = () => wrapper.unmount()
  openBoard({ tickets: [item] })
  useEnvironmentStore().environment = { name: 'repo', path: '/repo' }
  const contexts = useWorkContextsStore()
  contexts.loaded = true
  contexts.contexts = [{ id, title: 'Git-Leiste' } as never]
  return wrapper
}

it('zeigt den Rückweg zum Arbeitsstand und führt in seinen Editor zurück', async () => {
  const wrapper = mountPage()
  const view = useViewStore()
  await view.navigate({ type: 'workContext', id })
  useReviewReturnStore().open(id, item.path, 0)
  await flushPromises()
  expect(view.view).toEqual({ kind: 'review', path: item.path })
  const back = wrapper.get('.back-link')
  expect(back.text()).toBe('Zurück zu Git-Leiste')
  await back.trigger('click')
  await flushPromises()
  expect(view.view).toEqual({ kind: 'workContext', id })
})

it('zeigt aus dem Backlog keinen Rückweg zum Arbeitsstand', async () => {
  const wrapper = mountPage()
  useWorkflowNavigationStore().openReview(item.path)
  await flushPromises()
  expect(useViewStore().view).toEqual({ kind: 'review', path: item.path })
  expect(wrapper.find('.back-link').exists()).toBe(false)
})
