/**
 * Die Inbox bietet dem Prüfchat `review-threads` an (erweiterungen/27): Sie gilt, solange sie läuft, abgeschaltet
 * gibt es keinen Anbieter. Lesen kommt aus ihrem Store, Liste, Gespräch, Rückfrage und Verwerfen über ihre Kanäle;
 * ihre Absagen bilden auf die Gründe der Fähigkeit ab.
 */
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { message, snapshot, uid } from '@tests/fakes/inbox-snapshot'
import { inboxReviewThreads } from '@src/renderer/src/composables/use-inbox-review-threads'
import { inboxRenderer } from '@src/renderer/src/plugins/inbox'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { useCapabilitiesStore } from '@src/renderer/src/stores/capabilities'
import { useInboxStore } from '@src/renderer/src/stores/inbox'

const path = '.scratch/a/issues/01-test.md'
const question = { path, recipient: 'agent:tester', body: 'Warum?', requestId: uid(4) }

function setup() {
  const api = createFakeApi()
  const { wrapper } = mountWithApp(defineComponent({ render: () => h('div') }), { api })
  return { api, wrapper }
}

describe('review-threads der Inbox (Fenster)', () => {
  it('gilt, solange die Inbox läuft; abgeschaltet gibt es keinen Anbieter', async () => {
    const { wrapper } = setup()
    expect(useCapabilitiesStore().get('review-threads')).toBe(inboxRenderer.capabilities?.['review-threads'])
    expect(useCapabilitiesStore().get('review-threads')?.read).toBe(inboxReviewThreads.read)
    usePluginStates().setEnabled('inbox', false)
    await flushPromises()
    expect(useCapabilitiesStore().get('review-threads')).toBeUndefined()
    wrapper.unmount()
  })

  it('liest Chat, Empfänger und Namen aus ihrem Store', () => {
    const { wrapper } = setup()
    const state = snapshot([message(1)], { manual: 'pruefer' })
    useInboxStore().snapshot = state
    const { messages, participants } = state.threads[0]!
    expect(inboxReviewThreads.chat({ chatId: uid(900) })).toEqual({ value: { messages, participants } })
    expect(inboxReviewThreads.chat({ chatId: uid(901) })).toEqual({ value: null })
    const all = inboxReviewThreads.recipients({})
    expect('value' in all && all.value.map(({ id }) => id)).toEqual(['architekt', 'tester', 'pruefer'])
    const some = inboxReviewThreads.recipients({ participants: ['human:owner', 'agent:tester'] })
    expect('value' in some && some.value).toEqual([{ id: 'tester', name: 'tester' }])
    expect(inboxReviewThreads.name({ participant: 'human:owner' })).toEqual({ value: 'Du' })
    expect(inboxReviewThreads.name({ participant: 'agent:tester' })).toEqual({ value: 'tester' })
    wrapper.unmount()
  })

  it('bildet Antworten der Kanäle ab: fehlend null, Absage refused, offene Frage changed, Wurf unavailable', async () => {
    const { api, wrapper } = setup()
    api.inbox.reviewThread.mockResolvedValueOnce({ reason: 'missing' })
    expect(await inboxReviewThreads.read({ path })).toEqual({ value: null })
    api.inbox.reviewThread.mockRejectedValueOnce(Error('aus'))
    expect(await inboxReviewThreads.read({ path })).toEqual({ reason: 'unavailable' })
    api.inbox.askReview.mockResolvedValueOnce({ reason: 'invalid-recipients' })
    expect(await inboxReviewThreads.ask(question)).toEqual({ reason: 'refused' })
    api.inbox.askReview.mockResolvedValueOnce({ reason: 'changed' })
    expect(await inboxReviewThreads.ask(question)).toEqual({ reason: 'changed' })
    api.inbox.askReview.mockResolvedValueOnce({ ok: true, id: uid(9) })
    expect(await inboxReviewThreads.ask(question)).toEqual({ value: { id: uid(9) } })
    api.inbox.discardReview.mockResolvedValueOnce({ ok: true })
    expect(await inboxReviewThreads.discard({ path, requestId: uid(4) })).toEqual({ value: true })
    api.inbox.reviewThreads.mockResolvedValueOnce({ reason: 'unavailable' })
    expect(await inboxReviewThreads.list()).toEqual({ reason: 'unavailable' })
    wrapper.unmount()
  })
})
