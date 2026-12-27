/** Die Stellen, die ein Agent markieren kann, in den echten Komponenten (agenten-zugriff/10, `view.highlight`). */
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { session, snapshot, feature, ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'
import { useAgentMarksStore } from '@src/renderer/src/stores/agent-marks'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import BoardCard from '@src/renderer/src/components/workflow/BoardCard.vue'
import FilePreviewCode from '@src/renderer/src/components/preview/FilePreviewCode.vue'
import SessionTile from '@src/renderer/src/components/sessions/SessionTile.vue'
import SessionTree from '@src/renderer/src/components/sessions/SessionTree.vue'

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 50, 20))
})
afterEach(() => vi.restoreAllMocks())

const shown = session({
  id: 's-1',
  title: 'Umbau',
  status: 'running',
  location: 'background',
  lastActivity: Date.now()
})

it('eine Session: ihre Kachel', async () => {
  const { wrapper } = mountWithApp(SessionTile, { props: { session: shown }, attach: true })
  await expect(useAgentMarksStore().mark({ session: sid('s-1') })).resolves.toBe(true)
  expect(wrapper.get('[data-agent-mark]').classes()).toContain('tile')
})

it('eine Session: ihre Zeile im Baum', async () => {
  const { wrapper, pinia } = mountWithApp(SessionTree, { attach: true })
  useSessionsStore(pinia).sessions = [shown, session({ ...shown, id: 's-2' })]
  await flushPromises()
  await expect(useAgentMarksStore().mark({ session: sid('s-1') })).resolves.toBe(true)
  expect(wrapper.findAll('[data-agent-mark]').map((one) => one.attributes('data-key'))).toEqual(['s:s-1'])
})

it('ein Ticket: seine Karte', async () => {
  const one = ticket({ feature: 'alpha', number: '01', path: '.scratch/alpha/issues/01-a.md' })
  const { wrapper, pinia } = mountWithApp(BoardCard, { props: { ticket: one, dragging: false }, attach: true })
  useWorkflowStateStore(pinia).snapshot = snapshot({ features: [feature()], tickets: [one] })
  await expect(useAgentMarksStore().mark({ ticket: one.path })).resolves.toBe(true)
  expect(wrapper.get('[data-agent-mark]').classes()).toContain('card')
})

it('eine Zeile: im Code; hinter dem Ende gibt es keine', async () => {
  const props = { text: 'a\nb\nc', highlighted: undefined, draft: undefined, editable: false }
  const code = mountWithApp(FilePreviewCode, { props: { ...props, marked: 2 } as never })
  expect(code.wrapper.find('[data-agent-mark]').exists()).toBe(true)
  const past = mountWithApp(FilePreviewCode, { props: { ...props, marked: 9 } as never })
  expect(past.wrapper.find('[data-agent-mark]').exists()).toBe(false)
})
