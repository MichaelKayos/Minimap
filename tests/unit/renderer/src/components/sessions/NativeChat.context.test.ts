// Ticket 45, Kriterium 4, wie 43 (NativeChat.planning.test.ts): Quellen, Fehler und Übergabe im nativen Chat und in
// der Übersicht. Ein Wechsel Session → Übersicht → Session behält den Entwurf beider Ansichten (er liegt im
// Hauptprozess) und den Nachrichtenentwurf. Erst die bestätigte Vorschau sendet, auch doppelt geklickt genau einmal.
// Außer lokaler Auswahl und dem einen Senden ruft keine Ansicht eine Datei-, Netz- oder Nachrichtenfunktion.
import bug from '@fixtures/agent-driven-interactions/quick/bug.json'
import handoff from '@fixtures/agent-driven-interactions/quick/handoff.json'
import sources from '@fixtures/agent-driven-interactions/quick/sources.json'
import { flushPromises, type BaseWrapper } from '@vue/test-utils'
import type { Pinia } from 'pinia'
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { interactions } from '@src/shared/contract/interactions'
import { conversation } from '@src/shared/contract/native'
import type { FrameItem } from '@src/shared/interactions/frame'
import { QUICK_TYPE_NAMES } from '@src/shared/interactions/quick'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { createFakeApi, type FakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

/** Ein Ausschnitt der Ansicht: die ganze Ansicht oder eine Karte darin. */
type Scope = Pick<BaseWrapper<Node>, 'get' | 'findAll'>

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

type Fixture = { example: { content: { type: string } }; answer: ComposeValues }

/** Der Hauptprozess als Fake: Er hält die lokalen Werte der Frage und gibt sie jeder Ansicht. */
function mainProcess(fixture: Fixture) {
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
  const content = fixture.example.content
  const shown = quickFrameOf(content)!
  let values: ComposeValues = { ...fixture.answer }
  const item = (): FrameItem => ({
    interactionId: `i-${content.type}`,
    version: 1,
    sessionId,
    state: 'pending',
    block: QUICK_TYPE_NAMES.find((name) => name === content.type)!,
    ...(shown.question.text !== undefined && { title: shown.question.text }),
    question: shown.question,
    compose: shown.compose!,
    values,
    shownHere: true
  })
  api.answer(interactions.open, () => ({ local: true }))
  api.answer(interactions.items, () => [item()])
  api.answer(interactions.select, (input) => {
    if ('leafId' in input) values = { ...values, [input.leafId]: input.value }
    return item()
  })
  let finish: (() => void) | undefined
  api.answer(
    interactions.send,
    () =>
      new Promise((done) => {
        finish = () => done({ ...item(), state: 'answered' })
      })
  )
  return { api, item, finish: () => finish?.() }
}

function inSession(api: FakeApi, pinia?: Pinia) {
  return mountWithApp(NativeChat, { attach: true, props: { sessionId, title: 'Test' }, api, ...(pinia && { pinia }) })
}

function inOverview(api: FakeApi, pinia: Pinia, item: FrameItem) {
  return mountWithApp(InteractionFrame, { attach: true, props: { item }, api, pinia })
}

/** Was ein Feld zeigt: die gewählten IDs der Mehrfachauswahl oder den Text. */
function shownValue(wrapper: Scope, id: string): string | string[] {
  const boxes = wrapper.findAll<HTMLInputElement>(`[data-field="${id}"] input[type="checkbox"]`)
  if (boxes.length) return boxes.filter((box) => box.element.checked).map((box) => box.element.value)
  return wrapper.get<HTMLInputElement>(`[data-field="${id}"] textarea, [data-field="${id}"] input`).element.value
}
const text = (id: string, value: string) => (wrapper: Scope) =>
  wrapper.get(`[data-field="${id}"] textarea, [data-field="${id}"] input`).setValue(value)
const box = (id: string, checked: boolean) => (wrapper: Scope) =>
  wrapper.get(`input[type="checkbox"][value="${id}"]`).setValue(checked)

/** Die Funktionen der API, die eine Ansicht aufgerufen hat, als `bereich.name`. */
function called(api: FakeApi): string[] {
  return Object.entries(api).flatMap(([section, part]) =>
    part && typeof part === 'object'
      ? Object.entries(part as Record<string, unknown>)
          .filter(([, fn]) => vi.isMockFunction(fn) && fn.mock.calls.length > 0)
          .map(([name]) => `${section}.${name}`)
      : []
  )
}
/**
 * Alles, was Session und Übersicht dabei aufrufen dürfen: Lesen (`reads` im Vertrag) und Abonnieren des eigenen
 * Stands, Sichern des eigenen Nachrichtenentwurfs, Öffnen und Schließen des Rahmens, lokale Auswahl und das eine
 * Senden an den Hauptprozess. Freigaben, Dateikopien, Netzzugriffe, Mails oder ein Lauf stehen nicht darin.
 */
const ALLOWED = new Set([
  'native.snapshot',
  'native.capabilities',
  'native.changes',
  'native.mail',
  'native.onMailChanged',
  'native.onResynced',
  'native.onUpdated',
  'native.unsubscribe',
  'native.saveDraft',
  'interactions.open',
  'interactions.close',
  'interactions.select',
  'interactions.send',
  'interactionAccess.files',
  'interactionAccess.network'
])

const CASES = [
  {
    name: 'sources',
    fixture: sources,
    field: 'sourceIds',
    inChat: box('interview', true),
    inOverview: box('pilot', false),
    kept: { sourceIds: ['parser', 'interview'] }
  },
  {
    name: 'bug',
    fixture: bug,
    field: 'expected',
    inChat: text('expected', 'Alle Zeilen\nohne Fehler'),
    inOverview: text('actual', '<b>leer</b>'),
    kept: { expected: 'Alle Zeilen\nohne Fehler', actual: '<b>leer</b>' }
  },
  {
    name: 'handoff',
    fixture: handoff,
    field: 'owner',
    inChat: text('owner', 'Tom'),
    inOverview: text('next', 'Release prüfen'),
    kept: { owner: 'Tom', next: 'Release prüfen' }
  }
] as const

describe.each(CASES)('Baustein $name beim Wechsel zwischen Session und Übersicht', (one) => {
  it('behält Entwurf und Nachrichtenentwurf, sendet erst bestätigt genau einmal und nichts nach außen', async () => {
    const { api, item, finish } = mainProcess(one.fixture)
    const session = inSession(api)
    useInteractionsStore(session.pinia).items = [item()]
    useNativeChatStore(session.pinia).draftFor(sessionId).text = 'Normale Nachricht'
    await flushPromises()
    await one.inChat(session.wrapper.get(`[data-interaction="${item().interactionId}"]`))
    await flushPromises()
    session.wrapper.unmount()

    const overview = inOverview(api, session.pinia, item())
    await flushPromises()
    expect(shownValue(overview.wrapper, one.field)).toEqual(item().values?.[one.field])
    await one.inOverview(overview.wrapper)
    await flushPromises()
    overview.wrapper.unmount()

    const back = inSession(api, session.pinia)
    useInteractionsStore(back.pinia).items = [item()]
    await flushPromises()
    const card = back.wrapper.get(`[data-interaction="${item().interactionId}"]`)
    for (const [id, value] of Object.entries(one.kept)) expect(shownValue(card, id)).toEqual(value)
    expect(card.find('script, b').exists()).toBe(false)
    expect(useNativeChatStore(back.pinia).draftFor(sessionId).text).toBe('Normale Nachricht')
    expect(back.wrapper.get<HTMLTextAreaElement>('.editor textarea').element.value).toBe('Normale Nachricht')
    expect(api.interactions.send).not.toHaveBeenCalled()
    back.wrapper.unmount()

    // Erst die bestätigte Vorschau in der Übersicht sendet; ein zweiter Klick während des Sendens nicht noch einmal.
    const confirm = inOverview(api, session.pinia, item())
    await flushPromises()
    await confirm.wrapper.get('[data-test="send"]').trigger('click')
    await confirm.wrapper.get('[data-test="send"]').trigger('click')
    finish()
    await flushPromises()
    expect(api.interactions.send).toHaveBeenCalledTimes(1)
    expect(api.interactions.send).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'send', values: { ...one.fixture.answer, ...one.kept } })
    )
    expect(api.native.start).not.toHaveBeenCalled()
    expect(called(api).filter((name) => !ALLOWED.has(name))).toEqual([])
  })
})
