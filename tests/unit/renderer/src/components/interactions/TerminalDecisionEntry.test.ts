// agent-driven-interactions/34: Verweise im Terminal und der Eintrag im Kopf einer Terminal-Session öffnen die
// eigene Interaktion der Session in der Großansicht, mit Rücksprung und erhaltenem Entwurf.
import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import TerminalDecisionEntry from '@src/renderer/src/components/interactions/TerminalDecisionEntry.vue'
import { openTerminalLink } from '@src/renderer/src/composables/use-terminal-decisions'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useViewStore } from '@src/renderer/src/stores/view'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { session } from '@tests/unit/builders'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const item = (id: string, parts: Partial<FrameItem> = {}): FrameItem => ({
  interactionId: id,
  version: 1,
  title: `Titel ${id}`,
  sessionId: sid('s1'),
  state: 'pending',
  question: { id: 'q', options: [{ id: 'a', label: 'A' }] },
  ...parts
})

const ITEMS = [
  item('nav'),
  item('stil', { purpose: 'quiz' }),
  item('fremd', { sessionId: sid('s2') }),
  item('fertig', { state: 'answered', sent: { kind: 'answer', optionId: 'a', delivery: 'delivered' } })
]

async function mountEntry(sessionId = 's1', kind: 'terminal' | 'native' = 'terminal') {
  const api = createFakeApi()
  api.answer(interactions.items, () => ITEMS)
  const mounted = mountWithApp(TerminalDecisionEntry, { api, props: { sessionId: sid(sessionId) } })
  useSessionsStore().sessions = [session({ id: sessionId, ...(kind === 'native' && { kind: 'native' }) })]
  const store = useInteractionsStore()
  store.follow()
  await flushPromises()
  const navigate = vi.spyOn(useViewStore(), 'navigate').mockResolvedValue(true)
  return { ...mounted, store, navigate }
}

const DECISIONS = { type: 'page', kind: 'decisions' }

it('zwei Verweise im selben Terminal öffnen je ihre eigene Interaktion, mit Rücksprung in die Session', async () => {
  const { store, navigate } = await mountEntry()
  openTerminalLink(sid('s1'), 'minimap://interaction/nav')
  expect(store.chosen).toBe('nav')
  expect(store.returnTo).toEqual({ sessionId: 's1', interactionId: 'nav' })
  openTerminalLink(sid('s1'), 'minimap://interaction/stil')
  expect(store.chosen).toBe('stil')
  expect(store.returnTo).toEqual({ sessionId: 's1', interactionId: 'stil' })
  expect(navigate.mock.calls).toEqual([[DECISIONS], [DECISIONS]])
})

it('ein unbekanntes Ziel und eine fremde Session öffnen nichts, weder Datei noch Browser', async () => {
  const { store, navigate, api } = await mountEntry()
  openTerminalLink(sid('s1'), 'minimap://interaction/gibt-es-nicht')
  openTerminalLink(sid('s1'), 'minimap://interaction/fremd')
  openTerminalLink(sid('s1'), 'minimap://interaction/nav/../fremd')
  expect(store.chosen).toBeUndefined()
  expect(store.returnTo).toBeUndefined()
  expect(navigate).not.toHaveBeenCalled()
  expect(api.app.openExternal).not.toHaveBeenCalled()
  expect(api.explorer.existingFiles).not.toHaveBeenCalled()
})

it('der abgeschlossene Verweis zeigt die Antwort und stellt nichts erneut zu', async () => {
  const { store, navigate, api } = await mountEntry()
  openTerminalLink(sid('s1'), 'minimap://interaction/fertig')
  expect(store.chosen).toBe('fertig')
  expect(navigate).toHaveBeenCalledOnce()
  await flushPromises()
  expect(api.interactions.send).not.toHaveBeenCalled()
  expect(api.interactions.confirmRequest).not.toHaveBeenCalled()
})

it('der Sessionkopf bleibt der Einstieg: Art und Statuswort, ein Klick öffnet mit Rücksprung', async () => {
  const { wrapper, store, navigate } = await mountEntry()
  const button = wrapper.get('button')
  expect(button.text()).toBe('Entscheidung Offen')
  expect(button.attributes('title')).toBe('Titel nav')
  await button.trigger('click')
  expect(store.chosen).toBe('nav')
  expect(store.returnTo).toEqual({ sessionId: 's1', interactionId: 'nav' })
  expect(navigate).toHaveBeenCalledWith(DECISIONS)
})

it('der Wechsel über den Sessionkopf und zurück erhält Auswahl und Entwurf', async () => {
  const { wrapper, store } = await mountEntry()
  openTerminalLink(sid('s1'), 'minimap://interaction/stil')
  store.draftOwn('stil', 'Meine Antwort')
  // „Zur Session“ (N47) vergisst nur den Rücksprung; die Auswahl bleibt.
  store.returnTo = undefined
  await flushPromises()
  expect(wrapper.get('button').text()).toBe('Quiz Offen')
  await wrapper.get('button').trigger('click')
  expect(store.chosen).toBe('stil')
  expect(store.ownDrafts).toEqual({ stil: 'Meine Antwort' })
})

it('fehlt ohne Interaktion der Session und in einer nativen Session', async () => {
  expect((await mountEntry('s3')).wrapper.find('button').exists()).toBe(false)
  const native = await mountEntry('s1', 'native')
  expect(native.wrapper.find('button').exists()).toBe(false)
})

it('ohne die Erweiterung gibt es weder Eintrag noch Öffner für das Terminal', async () => {
  const { pinia } = await mountEntry()
  const slots = usePluginSlotsStore(pinia)
  expect(slots.terminalSession?.openLink).toBe(openTerminalLink)
  useSettingsStore(pinia).values = { ...useSettingsStore(pinia).values, pluginSwitches: { interactions: 'off' } }
  expect(slots.terminalSession).toBeUndefined()
})
