// Ticket 43 mit native-agent-sessions/47: Tagesplanung und Auftragsrahmen im nativen Chat und in der Übersicht.
// Ein Wechsel Session → Übersicht → Session behält in beiden Bausteinen den Entwurf (er liegt im Hauptprozess) und
// lässt den normalen Nachrichtenentwurf unverändert. Erst Senden aus der bestätigten Vorschau ergibt genau ein Ereignis.
import { flushPromises } from '@vue/test-utils'
import type { Pinia } from 'pinia'
import * as v from 'valibot'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { interactions } from '@src/shared/contract/interactions'
import { conversation } from '@src/shared/contract/native'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { createFakeApi, type FakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'
import { planItem } from '../interactions/plan-item'

const sessionId = sid('0b2bcfa8-161a-4896-ae95-df56a14b722f')
const free = v.parse(conversation, {
  snapshot: {
    sessionId,
    providerId: 'fake',
    accountId: 'local',
    threadId: 'thread',
    sequence: 0,
    lastRun: null,
    phase: 'free'
  },
  history: []
})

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

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Der Hauptprozess als Fake: Er hält die lokalen Werte je Frage und gibt sie jeder Ansicht. */
function mainProcess(block: 'budget' | 'scope') {
  const api = createFakeApi({
    native: {
      snapshot: vi.fn().mockResolvedValue({ value: free }),
      start: vi.fn().mockResolvedValue({ value: free }),
      capabilities: vi.fn().mockResolvedValue({
        value: {
          models: [{ id: 'm', efforts: [], defaultEffort: null }],
          profiles: ['read-only'],
          features: { stream: 'confirmed', references: 'confirmed' },
          version: '1'
        }
      })
    }
  })
  let values: ComposeValues = {}
  const item = (): FrameItem => ({ ...planItem(block, values, sessionId), shownHere: true })
  api.answer(interactions.open, () => ({ local: true }))
  api.answer(interactions.items, () => [item()])
  api.answer(interactions.select, (input) => {
    if ('leafId' in input) values = { ...values, [input.leafId]: input.value }
    return item()
  })
  api.answer(interactions.send, () => ({ ...item(), state: 'answered' }))
  return { api, item }
}

function inSession(api: FakeApi, pinia?: Pinia) {
  return mountWithApp(NativeChat, { attach: true, props: { sessionId, title: 'Test' }, api, ...(pinia && { pinia }) })
}

/** Die Übersicht zeigt die gewählte Frage im Rahmen mit dem Stand des Hauptprozesses. */
function inOverview(api: FakeApi, pinia: Pinia, item: FrameItem) {
  return mountWithApp(InteractionFrame, { attach: true, props: { item }, api, ...(pinia && { pinia }) })
}

it('behält beim Wechsel Session → Übersicht → Session die Tagesplanung und den Nachrichtenentwurf', async () => {
  const { api, item } = mainProcess('budget')
  const session = inSession(api)
  const store = useInteractionsStore(session.pinia)
  store.items = [item()]
  const draft = useNativeChatStore(session.pinia).draftFor(sessionId)
  draft.text = 'Normale Nachricht'
  await flushPromises()
  await session.wrapper.get('[data-test="block-budget"] [data-entry="fix"] input').trigger('change')
  await flushPromises()
  session.wrapper.unmount()

  const overview = inOverview(api, session.pinia, item())
  await flushPromises()
  expect(overview.wrapper.get<HTMLInputElement>('[data-entry="fix"] input').element.checked).toBe(true)
  await overview.wrapper.get('[data-entry="repro"] input').trigger('change')
  await flushPromises()
  overview.wrapper.unmount()

  const back = inSession(api, session.pinia)
  useInteractionsStore(back.pinia).items = [item()]
  await flushPromises()
  const card = back.wrapper.get('[data-test="block-budget"]')
  expect(card.findAll('input:checked')).toHaveLength(2)
  expect(card.findAll('[data-entry]').map((row) => row.attributes('data-entry'))).toEqual([
    'fix',
    'repro',
    'test',
    'docs'
  ])
  expect(useNativeChatStore(back.pinia).draftFor(sessionId).text).toBe('Normale Nachricht')
  expect((back.wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('Normale Nachricht')
  expect(api.interactions.send).not.toHaveBeenCalled()
  back.wrapper.unmount()

  // Erst die bestätigte Vorschau in der Übersicht sendet, genau einmal.
  const confirm = inOverview(api, session.pinia, item())
  await flushPromises()
  expect(confirm.wrapper.get('[data-test="draft"]').text()).toContain('1. Parser korrigieren · 2. Importfehler')
  await confirm.wrapper.get('[data-test="send"]').trigger('click')
  await flushPromises()
  expect(api.interactions.send).toHaveBeenCalledTimes(1)
  expect(api.interactions.send).toHaveBeenCalledWith(
    expect.objectContaining({ action: 'send', values: { taskIds: ['fix', 'repro'] } })
  )
})

it('behält beim Wechsel den Auftragsrahmen und sendet nichts ohne Bestätigung', async () => {
  const { api, item } = mainProcess('scope')
  const session = inSession(api)
  useInteractionsStore(session.pinia).items = [item()]
  useNativeChatStore(session.pinia).draftFor(sessionId).text = 'Bleibt'
  await flushPromises()
  await session.wrapper.get('[data-field="include"] textarea').setValue('Den Import korrigieren')
  await flushPromises()
  session.wrapper.unmount()

  const overview = inOverview(api, session.pinia, item())
  await flushPromises()
  const include = overview.wrapper.get<HTMLTextAreaElement>('[data-field="include"] textarea').element
  expect(include.value).toBe('Den Import korrigieren')
  await overview.wrapper.get('[data-field="acceptance"] textarea').setValue('Drei Spalten')
  await flushPromises()
  overview.wrapper.unmount()

  const back = inSession(api, session.pinia)
  useInteractionsStore(back.pinia).items = [item()]
  await flushPromises()
  const shown = back.wrapper.get<HTMLTextAreaElement>('[data-field="acceptance"] textarea').element
  expect(shown.value).toBe('Drei Spalten')
  expect(useNativeChatStore(back.pinia).draftFor(sessionId).text).toBe('Bleibt')
  expect(api.interactions.send).not.toHaveBeenCalled()
})
