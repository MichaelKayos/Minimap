// „Zur Frage“ im Dialog „Autopilot“ (agent-inbox/13, Beitrag `openQuestion`): nur am Lauf, der auf eine Rückfrage
// wartet; der Dialog schließt, und die Inbox zeigt die Nachricht. Ohne die Inbox fehlt der Knopf.
import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import type { AutopilotView } from '@src/shared/autopilot/runs'
import AutopilotDialog from '@src/renderer/src/components/dialogs/AutopilotDialog.vue'
import { useAutopilotStore } from '@src/renderer/src/stores/autopilot'
import { useInboxChatOpenStore } from '@src/renderer/src/stores/inbox-chat-open'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { useViewStore } from '@src/renderer/src/stores/view'
import { sid } from '@tests/fakes/session-id'
import { mountWithApp } from '@tests/unit/mount'

const question = { threadId: 'chat-1', messageId: 'frage-1' }
const path = (number: string) => `.scratch/alpha/issues/${number}-t.md`
const view: AutopilotView = {
  known: true,
  on: true,
  concurrency: 1,
  running: 0,
  trigger: { kind: 'set', column: 'ready' },
  starting: [],
  pickable: [],
  held: [],
  claimed: [],
  stuck: [],
  runs: [
    { ticket: path('02'), sessionId: sid('a'), start: 1, result: 'deciding', question },
    { ticket: path('03'), sessionId: sid('b'), start: 2, result: 'deciding' }
  ]
}

async function show() {
  const { wrapper } = mountWithApp(AutopilotDialog, { attach: true })
  useAutopilotStore().view = view
  await flushPromises()
  return { wrapper, rows: () => wrapper.get('.working').findAll('li') }
}

it('steht nur am Lauf mit Rückfrage, schließt den Dialog und öffnet die Inbox an der Frage', async () => {
  const { wrapper, rows } = await show()
  expect(rows().map((row) => row.get('.status-word').text())).toEqual([
    'wartet auf Entscheidung',
    'wartet auf Entscheidung'
  ])
  expect(rows().map((row) => row.find('.to-question').exists())).toEqual([true, false])
  // Mit dem zweiten Knopf bliebe vom Titel sonst fast nichts.
  expect(rows().map((row) => row.get('.row').classes('stacked'))).toEqual([true, false])
  const navigate = vi.spyOn(useViewStore(), 'navigate').mockResolvedValue(true)
  expect(rows()[0]!.get('.to-question').text()).toBe('Zur Frage')
  await rows()[0]!.get('.to-question').trigger('click')
  await flushPromises()
  expect(wrapper.emitted('close')).toHaveLength(1)
  expect(navigate).toHaveBeenCalledWith({ type: 'page', kind: 'inbox' })
  expect(useInboxChatOpenStore().request).toEqual(question)
})

it('fehlt ohne die Inbox', async () => {
  const { rows } = await show()
  vi.spyOn(usePluginSlotsStore(), 'openQuestion', 'get').mockReturnValue(undefined)
  useAutopilotStore().view = { ...view }
  await flushPromises()
  expect(rows()[0]!.find('.to-question').exists()).toBe(false)
})
