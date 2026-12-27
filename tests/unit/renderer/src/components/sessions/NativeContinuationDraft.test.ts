import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import type { Continuation } from '@src/shared/work-contexts/continuations'
import { useNativeContinuationStore } from '@src/renderer/src/stores/native-continuation'
import { useWorkContextSessionsStore } from '@src/renderer/src/stores/work-context-sessions'
import NativeContinuationDraft from '@src/renderer/src/components/sessions/NativeContinuationDraft.vue'

// Die gebundene Übergabe am Eingabefeld (M15, Ticket 70): Zustand als Wort, Text lesbar, Sperre
// mit Grund und neuer Prüfung, Entfernen nur vor der Verwendung.

const session = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const bound: Continuation = {
  session,
  source: 'alt',
  contextId: '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11',
  derivationId: '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12',
  digest: '0123456789abcdef',
  text: 'Weiter mit dem Export',
  created: 1
}

const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
  vi.restoreAllMocks()
})

async function setup(item: Continuation) {
  const { wrapper, api, pinia } = mountWithApp(NativeContinuationDraft, {
    language: 'de',
    props: { sessionId: session, providerId: 'codex', phase: 'free' },
    api: {
      workContextContinuations: {
        drop: vi.fn().mockResolvedValue({ value: true }),
        list: vi.fn().mockResolvedValue({ value: [] })
      }
    }
  })
  mounted.push(wrapper)
  useNativeContinuationStore(pinia).items = [item]
  await flushPromises()
  return { wrapper, api, pinia }
}

it('zeigt die bereite Übergabe mit Text und lässt sie entfernen', async () => {
  const { wrapper, api } = await setup(bound)
  expect(wrapper.find('[role="status"]').text()).toContain('Bereit')
  expect(wrapper.find('.text').text()).toBe('Weiter mit dem Export')
  expect(wrapper.find('button.recheck').exists()).toBe(false)
  await wrapper.find('button.remove').trigger('click')
  await flushPromises()
  expect(api.workContextContinuations.drop).toHaveBeenCalledWith({ session })
})

it('nennt eine Sperre mit Grund und bietet neue Prüfung an', async () => {
  const { wrapper } = await setup({ ...bound, blocked: 'revoked' })
  expect(wrapper.find('[role="status"]').text()).toContain('Gesperrt · Freigabe widerrufen')
  expect(wrapper.find('button.recheck').exists()).toBe(true)
})

it('lässt eine verwendete Übergabe als Nachweis stehen', async () => {
  const { wrapper } = await setup({ ...bound, outcome: 'sent' })
  expect(wrapper.find('[role="status"]').text()).toContain('Übermittelt')
  expect(wrapper.find('button.remove').exists()).toBe(false)
})

it('bietet nach ungewisser Übermittlung neue Prüfung und Entfernen an', async () => {
  const { wrapper } = await setup({ ...bound, outcome: 'unclear' })
  expect(wrapper.find('[role="status"]').text()).toContain('Übermittlung ungewiss')
  expect(wrapper.find('button.recheck').exists()).toBe(true)
  expect(wrapper.find('button.remove').exists()).toBe(true)
})

it('nennt nach endgültigem Löschen des Stands „Quelle gelöscht“ statt still zu verschwinden (72)', async () => {
  const { wrapper, pinia } = await setup(bound)
  useNativeContinuationStore(pinia).items = []
  useWorkContextSessionsStore(pinia).deleted = [{ session, contextId: bound.contextId, kind: 'continuation' }]
  await flushPromises()
  expect(wrapper.find('[role="status"]').text()).toMatch(/Übergabe\s*Quelle gelöscht/)
  expect(wrapper.find('button.remove').exists()).toBe(false)
})
