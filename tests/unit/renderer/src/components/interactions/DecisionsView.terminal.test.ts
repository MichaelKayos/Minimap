// agent-driven-interactions/34: Was ein Verweis aus dem Terminal auf der Seite „Entscheidungen“ zeigt. Die
// abgeschlossene Frage zeigt ihre Antwort und stellt nichts erneut zu; eine eigene Antwort im Entwurf übersteht
// den Weg zurück ins Terminal und wieder hinein.
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import DecisionsView from '@src/renderer/src/components/interactions/DecisionsView.vue'
import { openTerminalLink, showSessionDecision } from '@src/renderer/src/composables/use-terminal-decisions'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewStore } from '@src/renderer/src/stores/view'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { session } from '@tests/unit/builders'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const question = {
  id: 'layout',
  options: [
    { id: 'side', label: 'Seitenleiste' },
    { id: 'top', label: 'Kopfleiste' }
  ]
}
const done: FrameItem = {
  interactionId: 'fertig',
  version: 1,
  title: 'Erledigt',
  sessionId: sid('s1'),
  state: 'answered',
  question,
  sent: { kind: 'answer', optionId: 'side', delivery: 'delivered' }
}
const open: FrameItem = {
  interactionId: 'offen',
  version: 1,
  title: 'Offen',
  sessionId: sid('s1'),
  state: 'pending',
  question
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
})
afterEach(() => vi.unstubAllGlobals())

/** Die Umgebung mit ihren Fragen; die Seite selbst hängt erst `mountView` ein, wie es die Navigation täte. */
async function environment() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const api = createFakeApi()
  api.answer(interactions.items, () => [done, open])
  api.answer(interactions.open, ({ interactionId }) => ({ tabId: `g-${interactionId}` }))
  const mountView = () => mountWithApp(DecisionsView, { api, pinia }).wrapper
  // Erst die API der Tests, dann der Store, der ihr folgt.
  mountView().unmount()
  useSessionsStore().sessions = [session({ id: 's1' })]
  useInteractionsStore().follow()
  await flushPromises()
  vi.spyOn(useViewStore(), 'navigate').mockResolvedValue(true)
  return { api, mountView }
}

it('der abgeschlossene Verweis zeigt die Antwort mit Zustellung und stellt nichts erneut zu', async () => {
  const { api, mountView } = await environment()
  openTerminalLink(sid('s1'), 'minimap://interaction/fertig')
  const wrapper = mountView()
  await flushPromises()
  expect(wrapper.get('.frame h2').text()).toBe('Erledigt')
  expect(wrapper.get('.frame-foot .preview-value').text()).toBe('Seitenleiste · Zugestellt')
  expect(wrapper.get('header button').text()).toContain('Zur Session')
  expect(api.interactions.send).not.toHaveBeenCalled()
  expect(api.interactions.confirmRequest).not.toHaveBeenCalled()
})

it('eine eigene Antwort im Entwurf übersteht „Zur Session“ und den Weg über den Sessionkopf zurück', async () => {
  const { api, mountView } = await environment()
  openTerminalLink(sid('s1'), 'minimap://interaction/offen')
  const first = mountView()
  await flushPromises()
  await first
    .findAll('.frame-foot button')
    .find((button) => button.text() === 'Eigene Antwort')!
    .trigger('click')
  await first.get('textarea.own-field').setValue('Beides, aber schmal')
  first.unmount()
  await showSessionDecision(sid('s1'), 'offen')
  const again = mountView()
  await flushPromises()
  expect(again.get('.frame h2').text()).toBe('Offen')
  expect((again.get('textarea.own-field').element as HTMLTextAreaElement).value).toBe('Beides, aber schmal')
  expect(api.interactions.send).not.toHaveBeenCalled()
})
