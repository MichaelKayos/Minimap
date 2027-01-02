// agent-driven-interactions/34: Der Eintrag „Entscheidung“ im Kopf einer Terminal-Session kommt aus der Erweiterung
// (Behälter `terminalSession`); ohne sie und in der Leseansicht steht er nicht im Kopf.
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { expect, it } from 'vitest'
import { nextTick } from 'vue'
import SessionHeader from '@src/renderer/src/components/sessions/SessionHeader.vue'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import type { SessionId } from '@src/shared/brands'
import type { Session } from '@src/shared/session'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const finished = session({ id: 's1', title: 'Fertige Session', status: 'free', location: 'background' })

async function shown(props: { sessionId: SessionId; sessions: Session[]; reading?: boolean }) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const { wrapper } = mountWithApp(SessionHeader, { props, pinia })
  const question = { id: 'q', options: [{ id: 'a', label: 'A' }] }
  useInteractionsStore().items = [{ interactionId: 'i1', version: 1, sessionId: sid('s1'), state: 'pending', question }]
  await nextTick()
  return wrapper
}

it('zeigt den Einstieg der Interaktionen einer Terminal-Session, nicht in der Leseansicht und nicht ohne Erweiterung', async () => {
  const live = await shown({ sessionId: sid('s1'), sessions: [finished] })
  expect(live.find('.terminal-decision').text()).toBe('Entscheidung Offen')
  useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: { interactions: 'off' } }
  await flushPromises()
  expect(live.find('.terminal-decision').exists()).toBe(false)
  const reading = await shown({ sessionId: sid('s1'), sessions: [finished], reading: true })
  expect(reading.find('.terminal-decision').exists()).toBe(false)
})
