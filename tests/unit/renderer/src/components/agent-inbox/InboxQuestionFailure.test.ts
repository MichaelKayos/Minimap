// Ging die Antwort auf eine Rückfrage des Autopiloten nicht hinaus, steht der Grund in der Unterhaltung an der Frage
// (cli-aufrufe/57), mit den Wörtern aus `failures.refusals`.
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { RUN_REFUSALS } from '@src/shared/cli-calls/types'
import { messages } from '@src/shared/i18n/current'
import InboxView from '@src/renderer/src/components/agent-inbox/InboxView.vue'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import { mountWithApp } from '@tests/unit/mount'

let mounted: VueWrapper | undefined
afterEach(() => mounted?.unmount())

const question = message(7, { from: 'agent:minimap-autopilot', to: ['human:owner'], kind: 'question' })
const answer = message(8, { from: 'human:owner', to: ['agent:minimap-autopilot'], replyTo: question.id })

async function show(failures: Record<string, string>) {
  const view = mountWithApp(InboxView, {
    api: {
      inbox: {
        list: vi.fn().mockResolvedValue(snapshot([question, answer])),
        questionFailures: vi.fn().mockResolvedValue(failures)
      },
      inboxAccess: { list: vi.fn().mockResolvedValue({ value: { trust: 'approval', grants: [] } }) },
      host: { id: 'win32' }
    }
  })
  mounted = view.wrapper
  useInboxStore(view.pinia).follow()
  await flushPromises()
  return view
}

it.each(RUN_REFUSALS)('nennt „%s“ an der Frage', async (reason) => {
  const { wrapper } = await show({ [question.id]: reason })
  const row = wrapper.get(`[data-inbox-message="${question.id}"] .unsent`)
  expect(row.text()).toContain(messages().inbox.delivery.status.failed)
  expect(row.text()).toContain(messages().failures.refusals[reason])
  expect(wrapper.findAll('.unsent')).toHaveLength(1)
})

it('sagt an der Frage, dass die Antwort nach dem Ende des Laufs nicht mehr ankam (agent-inbox/13)', async () => {
  const { wrapper } = await show({ [question.id]: 'run-ended' })
  expect(wrapper.get('.unsent').text()).toContain(messages().inbox.questions.runEnded)
})

it('zeigt einen neuen Grund ohne neues Öffnen, vorher keinen', async () => {
  const { wrapper, api } = await show({})
  expect(wrapper.find('.unsent').exists()).toBe(false)
  api.emit('inbox.questionFailuresChanged', { [question.id]: 'too-large' })
  await flushPromises()
  expect(wrapper.get('.unsent').text()).toContain(messages().failures.refusals['too-large'])
})
