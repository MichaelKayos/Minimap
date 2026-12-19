import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import NativeActions from '@src/renderer/src/components/sessions/NativeActions.vue'

// „Arbeitsstand aus Chat“ im Menü der Session und der Weg weiter zur Übergabe (M15, Ticket 59).

const snapshot = parse(nativeSnapshot, {
  sessionId: 'ec678d71-042f-4024-ad50-21a833240cd1',
  phase: 'free',
  sequence: 0,
  accountId: 'local',
  providerId: 'codex',
  threadId: 't',
  lastRun: null
})
const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12'
// Die Dialoge laden erst beim Öffnen; hier stehen Platzhalter, die nur den Weg zeigen.
vi.mock('@src/renderer/src/components/sessions/NativeExcerpts.vue', () => ({
  __esModule: true,
  default: defineComponent({
    props: ['rows', 'texts', 'title'],
    emits: ['handoff', 'close'],
    setup:
      (_props, { emit }) =>
      () =>
        h('button', { class: 'stub-excerpts', onClick: () => emit('handoff', '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12') })
  })
}))
vi.mock('@src/renderer/src/components/sessions/NativeHandoff.vue', () => ({
  __esModule: true,
  default: defineComponent({
    props: ['contextId', 'snapshot'],
    setup: (props) => () => h('p', { class: 'stub-handoff' }, String(props.contextId))
  })
}))

const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
})

it('öffnet „Arbeitsstand aus Chat“ und danach die Übergabe mit dem neuen Stand', async () => {
  const { wrapper } = mountWithApp(NativeActions, {
    attach: true,
    props: {
      snapshot,
      draft: newDraft(),
      title: 'Chat',
      rows: [{ kind: 'user', id: 'u1', text: 'Frage' }],
      texts: new Map(),
      disabled: false,
      capabilities: undefined
    }
  })
  mounted.push(wrapper)
  await wrapper.get('.session-actions').trigger('click')
  await wrapper.get('[data-action=excerpts]').trigger('click')
  await vi.waitFor(() => wrapper.get('.stub-excerpts'))
  await wrapper.get('.stub-excerpts').trigger('click')
  await vi.waitFor(() => wrapper.get('.stub-handoff'))
  await flushPromises()
  expect(wrapper.find('.stub-excerpts').exists()).toBe(false)
  expect(wrapper.get('.stub-handoff').text()).toBe(id)
})
