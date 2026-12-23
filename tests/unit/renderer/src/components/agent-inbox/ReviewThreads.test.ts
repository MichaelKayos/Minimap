/**
 * Die Liste der Prüfchats in der Inbox (`ReviewThreads.vue`, Komponente der Inbox): Der Fall zog unverändert aus
 * `tests/unit/renderer/src/components/workflow/ReviewChat.test.ts` hierher (erweiterungen/27).
 */
import { it, expect, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { uid } from '@tests/fakes/inbox-snapshot'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import ReviewThreads from '@src/renderer/src/components/agent-inbox/ReviewThreads.vue'
const path = '.scratch/a/issues/01-test.md'
const reference = { ticket: path, threadId: uid(3), environment: uid(1) }
const note = {
  id: uid(3),
  version: 1,
  kind: 'note',
  anchor: { kind: 'lines', path: 'x.ts', start: 2, end: 2, side: 'old', text: 'alte Zeile' },
  text: 'Bitte korrigieren',
  revision: 'committed:abc',
  status: 'open'
} as const
const thread = { reference, events: [{ kind: 'review' as const, key: uid(3) + ':1', note, at: 1 }] }
let close: () => void
afterEach(() => close?.())
it('meldet eine fehlgeschlagene Chatliste und zeigt nach erneutem Laden die Prüfchats', async () => {
  const api = createFakeApi()
  api.inbox.reviewThreads.mockResolvedValueOnce({ reason: 'unavailable' }).mockResolvedValueOnce({ threads: [thread] })
  const { wrapper } = mountWithApp(ReviewThreads, { api })
  close = () => wrapper.unmount()
  await flushPromises()
  expect(wrapper.get('[role="status"]').text()).toContain('Prüfchat nicht verfügbar')
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(wrapper.find('[role="status"]').exists()).toBe(false)
  expect(wrapper.text()).toContain(path)
})
