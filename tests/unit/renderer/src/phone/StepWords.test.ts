/** Jede Lage der Zeile am Ende des Verlaufs hat ihr Wort, deutsch und englisch (remote-control/339, 358). */
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ChatActivity from '@src/renderer/src/phone/components/chat/ChatActivity.vue'
import LoadingRow from '@src/renderer/src/phone/components/chat/LoadingRow.vue'
import { glideTo } from '@src/renderer/src/phone/composables/glide-to'
import { mountWithApp } from '@tests/unit/mount'

enableAutoUnmount(afterEach)
beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }))
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it.each([
  ['sending', 'Wird gesendet …', 'Sending …'],
  ['offline', 'Keine Verbindung, wird erneut versucht …', 'No connection, retrying …'],
  ['starting', 'Angekommen, Agent startet …', 'Received, starting agent …'],
  ['thinking', 'Agent denkt nach …', 'Agent is thinking …'],
  ['working', 'Arbeitet', 'Working']
] as const)('nennt den Schritt %s', (step, de, en) => {
  for (const [language, words] of Object.entries({ de, en })) {
    const props = { step, sending: undefined, last: undefined, runMs: undefined }
    const { wrapper } = mountWithApp(ChatActivity, { props, language: language as 'de' | 'en' })
    expect(wrapper.text()).toBe(words)
  }
})

it.each([
  ['project', 'Projekt wird geöffnet …', 'Opening project …'],
  ['history', 'Verlauf wird geladen …', 'Loading history …'],
  ['messages', 'Neue Nachrichten werden geladen …', 'Loading new messages …']
] as const)('nennt, was lädt: %s', async (wait, de, en) => {
  for (const [language, words] of Object.entries({ de, en })) {
    const { wrapper } = mountWithApp(LoadingRow, { props: { wait }, language: language as 'de' | 'en' })
    await vi.advanceTimersByTimeAsync(300)
    expect(wrapper.text()).toBe(words)
    expect(wrapper.get('svg').classes()).toContain('motion-safe:animate-spin')
  }
})

it('dreht ohne Verbindung nichts und nennt den Grund', () => {
  const { wrapper } = mountWithApp(LoadingRow, { props: { wait: 'offline' }, language: 'de' })
  expect(wrapper.text()).not.toBe('')
  expect(wrapper.find('svg').exists()).toBe(false)
})

it('gleitet mit „Bewegung reduzieren“ nicht, sondern steht gleich am Ziel', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const box = document.createElement('div')
  const rested = vi.fn()
  glideTo({ box, target: () => 120, held: () => false, rested })
  expect(box.scrollTop).toBe(120)
  expect(rested).toHaveBeenCalledOnce()
})
