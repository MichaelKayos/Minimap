// native-agent-sessions/53: Leseposition, Entwurf, Fokus und Treffer je Gespräch; Anzeigepause neben der
// Unterbrechung; gebündelte Ansagen. Jede Prüfung spielt eine feste Ereignisfolge ab.
import { flushPromises } from '@vue/test-utils'
import type { Pinia } from 'pinia'
import * as v from 'valibot'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { watch } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { sid } from '@tests/fakes/session-id'
import { conversation } from '@src/shared/contract/native'
import { nativeEvent } from '@src/shared/sessions/native-session'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { liveText } from '@src/renderer/src/composables/use-announcer'
import { useComposerIntentStore } from '@src/renderer/src/stores/composer-intent'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { textMessage } from '@src/renderer/src/sessions/native-queue'

const first = sid('0b2bcfa8-161a-4896-ae95-df56a14b722f')
const second = sid('6f1c3a2e-8d4b-4c1a-9e2f-3b5d7a9c1e20')
const config = { cwd: '/repo', model: 'm', effort: null, profile: 'read-only' }
const base = (sessionId: string) => ({
  sessionId,
  providerId: 'fake',
  accountId: 'local',
  threadId: 'thread',
  sequence: 0,
  lastRun: null,
  phase: 'free'
})
const run = { sessionId: first, runId: 'run' }
const started = { ...run, kind: 'started', config, sequence: 1 }
const delta = { ...run, kind: 'text-delta', text: 'Hallo', sequence: 2 }
const done = v.parse(conversation, {
  snapshot: { ...base(first), sequence: 3 },
  history: [{ commandId: '1', prompt: 'Start', events: [started, delta, { ...run, kind: 'completed', sequence: 3 }] }]
})
const running = v.parse(conversation, {
  snapshot: { ...base(first), phase: 'active', runId: 'run', config, pending: [], sequence: 2 },
  history: [{ commandId: '1', prompt: 'Start', events: [started, delta] }]
})
/** Ein Lauf, der noch nichts geschrieben hat: Jedes Fragment danach gehört zu einer Antwort. */
const silent = v.parse(conversation, {
  snapshot: { ...base(first), phase: 'active', runId: 'run', config, pending: [], sequence: 1 },
  history: [{ commandId: '1', prompt: 'Start', events: [started] }]
})

let api: ReturnType<typeof createFakeApi>
let pinia: Pinia | undefined
let conversations: Record<string, v.InferOutput<typeof conversation>>
const mounts: { unmount(): void }[] = []
beforeEach(() => {
  conversations = {
    [first]: done,
    [second]: v.parse(conversation, {
      snapshot: { ...base(second), sequence: 3 },
      history: [{ commandId: '1', prompt: 'Anderes', events: [] }]
    })
  }
  pinia = undefined
  api = createFakeApi({
    native: {
      snapshot: vi.fn((id: string) => Promise.resolve({ value: conversations[id]! })),
      start: vi.fn(),
      steer: vi.fn(),
      interrupt: vi.fn().mockResolvedValue({ value: true }),
      capabilities: vi.fn().mockResolvedValue({
        value: {
          models: [{ id: 'm', efforts: [], defaultEffort: null }],
          profiles: ['read-only'],
          features: { stream: 'confirmed', steer: 'confirmed' },
          version: '1'
        }
      })
    }
  })
  liveText.value = ''
})
afterEach(() => {
  for (const mount of mounts.splice(0)) mount.unmount()
  vi.restoreAllMocks()
})

async function open(sessionId = first) {
  const result = mountWithApp(NativeChat, {
    attach: true,
    api,
    props: { sessionId, title: 'Test' },
    ...(pinia && { pinia })
  })
  pinia = result.pinia
  mounts.push(result.wrapper)
  await flushPromises()
  return result.wrapper
}
function close() {
  mounts.pop()?.unmount()
}
const emit = (event: object) => api.emitFor('native.updated', first, v.parse(nativeEvent, event))
const button = (wrapper: Awaited<ReturnType<typeof open>>, label: string) =>
  wrapper.findAll('button').find((one) => one.text() === label)
const notSent = () => {
  expect(api.native.start).not.toHaveBeenCalled()
  expect(api.native.steer).not.toHaveBeenCalled()
  expect(api.native.interrupt).not.toHaveBeenCalled()
}

it('hält mit der Anzeigepause nur die Darstellung an; der Lauf geht weiter und wird nicht unterbrochen', async () => {
  conversations[first] = running
  const wrapper = await open()
  await button(wrapper, 'Anzeige pausieren')!.trigger('click')
  expect(wrapper.get('footer').text()).toContain('Anzeige pausiert')
  emit({ ...delta, text: ' Welt', sequence: 3 })
  await flushPromises()
  expect(wrapper.get('.history').text()).not.toContain('Welt')
  notSent()
  await button(wrapper, 'Anzeige fortsetzen')!.trigger('click')
  expect(wrapper.get('.history').text()).toContain('Welt')
  expect(wrapper.get('footer').text()).not.toContain('Anzeige pausiert')
})

// Gesamtreview N7: Nach dem regulären Ende bleibt die Pause (siehe unten); beginnt danach ein neuer Lauf, zeigt der
// Verlauf ihn weiterhin nicht. Hält fest, was heute geschieht, bis darüber entschieden ist.
it('hält die Anzeige nach dem Ende auch über den Beginn eines neuen Laufs hinweg an', async () => {
  conversations[first] = running
  const wrapper = await open()
  await button(wrapper, 'Anzeige pausieren')!.trigger('click')
  emit({ ...run, kind: 'completed', sequence: 3 })
  emit({ ...started, runId: 'next', sequence: 4 })
  emit({ ...delta, runId: 'next', text: 'Zweiter Lauf', sequence: 5 })
  await flushPromises()
  expect(wrapper.get('.history').text()).not.toContain('Zweiter Lauf')
  expect(wrapper.get('footer').text()).toContain('Anzeige pausiert')
})

it('unterbricht nur mit „Unterbrechen“ und hebt dann auch die Anzeigepause auf', async () => {
  conversations[first] = running
  const wrapper = await open()
  await button(wrapper, 'Anzeige pausieren')!.trigger('click')
  expect(api.native.interrupt).not.toHaveBeenCalled()
  await wrapper.get('.interrupt').trigger('click')
  expect(api.native.interrupt).toHaveBeenCalledWith(run)
  emit({ ...run, kind: 'interrupted', sequence: 3 })
  await flushPromises()
  expect(wrapper.get('footer').text()).not.toContain('Anzeige pausiert')
  expect(button(wrapper, 'Anzeige fortsetzen')).toBeUndefined()
})

it('verdeckt keinen Fehler: Ein gescheiterter Lauf hebt die Anzeigepause auf', async () => {
  conversations[first] = running
  const wrapper = await open()
  await button(wrapper, 'Anzeige pausieren')!.trigger('click')
  emit({ ...run, kind: 'failed', reason: 'failed', reusable: true, sequence: 3 })
  await flushPromises()
  expect(wrapper.get('footer').text()).not.toContain('Anzeige pausiert')
  expect(wrapper.get('.history').text()).toContain('Auftrag fehlgeschlagen')
  notSent()
})

it('lässt den Fokus im Verlauf, wenn der Knopf der Pause mit dem Laufende verschwindet', async () => {
  conversations[first] = running
  const wrapper = await open()
  await button(wrapper, 'Anzeige pausieren')!.trigger('click')
  await button(wrapper, 'Anzeige fortsetzen')!.trigger('click')
  ;(button(wrapper, 'Anzeige pausieren')!.element as HTMLElement).focus()
  emit({ ...run, kind: 'completed', sequence: 3 })
  await flushPromises()
  expect(button(wrapper, 'Anzeige pausieren')).toBeUndefined()
  expect(document.activeElement).toBe(wrapper.get('.history').element)
})

it('springt bei einer Textauswahl im Verlauf nicht ans Ende, auch wenn die Antwort weiterläuft', async () => {
  conversations[first] = running
  const wrapper = await open()
  const history = wrapper.get('.history')
  Object.defineProperty(history.element, 'scrollHeight', { value: 3000, configurable: true })
  history.element.scrollTop = 3000
  await history.trigger('scroll')
  const text = history.get('article').element.firstChild ?? history.element
  vi.spyOn(document, 'getSelection').mockReturnValue({
    isCollapsed: false,
    anchorNode: text,
    focusNode: text
  } as unknown as Selection)
  Object.defineProperty(history.element, 'scrollHeight', { value: 4000, configurable: true })
  for (let token = 0; token < 5; token++) emit({ ...delta, text: ' mehr', sequence: 3 + token })
  await flushPromises()
  expect(history.element.scrollTop).toBe(3000)
})

it('sagt hundert Textfragmente nicht an und die fertige Antwort einmal, auch bei pausierter Anzeige', async () => {
  conversations[first] = silent
  const wrapper = await open()
  const said: string[] = []
  const stop = watch(liveText, (text) => text && said.push(text))
  const statuses = () => wrapper.findAll('[role="status"], [aria-live]').map((one) => one.text())
  const before = statuses()
  for (let token = 0; token < 100; token++) emit({ ...delta, text: ' x', sequence: 2 + token })
  await flushPromises()
  expect(said).toEqual([])
  expect(statuses()).toEqual(before)
  await button(wrapper, 'Anzeige pausieren')!.trigger('click')
  emit({ ...run, kind: 'completed', sequence: 102 })
  await flushPromises()
  stop()
  expect(said).toEqual(['Neuer Beitrag · Anzeige pausiert'])
  // Ein regulär beendeter Lauf lässt die Pause stehen, bis sie aufgehoben wird.
  expect(button(wrapper, 'Anzeige fortsetzen')).toBeDefined()
})

it('ordnet Entwurf, Treffer, Absicht und Warteschlange beim Wechsel der richtigen Session zu und sendet nichts', async () => {
  conversations[first] = running
  let wrapper = await open()
  await wrapper.get('textarea').setValue('Entwurf eins')
  await wrapper.get('.find-button').trigger('click')
  await wrapper.get('.find input').setValue('Hallo')
  await flushPromises()
  expect(wrapper.get('.find [role="status"]').text()).toBe('1 / 1')
  const store = useNativeChatStore(pinia)
  store.draftFor(first).queue.items.push({ ...textMessage('Später', config as never), id: 'q1' })
  store.draftFor(first).queue.waiting = 'run'
  useComposerIntentStore(pinia).begin(first, { kind: 'ask', key: 'ask:x', subject: 'Frage', refusal: () => undefined })
  close()

  wrapper = await open(second)
  expect(wrapper.get('textarea').element.value).toBe('')
  expect(wrapper.find('.find').exists()).toBe(false)
  await wrapper.get('.find-button').trigger('click')
  expect(wrapper.get<HTMLInputElement>('.find input').element.value).toBe('')
  expect(store.draftFor(second).queue.items).toEqual([])
  close()

  // Inzwischen ist der Lauf fertig; die vorgemerkte Nachricht bleibt trotzdem stehen.
  conversations[first] = done
  wrapper = await open()
  expect(useComposerIntentStore(pinia).open[first]?.intent.subject).toBe('Frage')
  await wrapper.get('.find-button').trigger('click')
  await flushPromises()
  expect(wrapper.get<HTMLInputElement>('.find input').element.value).toBe('Hallo')
  expect(wrapper.get('.find [role="status"]').text()).toBe('1 / 1')
  useComposerIntentStore(pinia).end(first)
  await flushPromises()
  expect(wrapper.get('textarea').element.value).toBe('Entwurf eins')
  expect(store.draftFor(first).queue).toMatchObject({ items: [{ id: 'q1', text: 'Später' }], waiting: null })
  notSent()
})

it('stellt die Leseposition einer Session an derselben Zeile wieder her, auch wenn darüber etwas wuchs', async () => {
  // Wo die Zeilen im Inhalt stehen; im Fenster steht eine Zeile um die Scrollhöhe des Verlaufs höher.
  const layout: Record<string, number> = { a2: 110 }
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const row = this.dataset['row']
    const top = row ? (layout[row] ?? -1000) - (this.closest('.history')?.scrollTop ?? 0) : 0
    return { top, bottom: top + 290, left: 0, right: 0, width: 0, height: 290, x: 0, y: top } as DOMRect
  })
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(3000)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
  let wrapper = await open()
  const history = wrapper.get('.history')
  history.element.scrollTop = 160
  await history.trigger('scroll')
  close()

  wrapper = await open(second)
  expect(wrapper.get('.history').element.scrollTop).toBe(3000)
  close()

  // Darüber ist etwas gewachsen: Die Antwort steht 190 Pixel tiefer und wieder 50 Pixel über dem Rand.
  layout['a2'] = 300
  wrapper = await open()
  expect(wrapper.get('.history').element.scrollTop).toBe(350)
  expect(wrapper.find('.latest').exists()).toBe(true)
})

it('gibt den Fokus mit Schreibmarke zurück, nimmt ihn aber keinem anderen Element weg', async () => {
  let wrapper = await open()
  const field = wrapper.get<HTMLTextAreaElement>('textarea')
  await field.setValue('Entwurf eins')
  field.element.focus()
  field.element.setSelectionRange(3, 3)
  await field.trigger('keyup', { key: 'ArrowLeft' })
  close()
  wrapper = await open()
  expect(document.activeElement).toBe(wrapper.get('textarea').element)
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.selectionStart).toBe(3)
  close()

  const outside = document.createElement('button')
  document.body.append(outside)
  outside.focus()
  await open()
  expect(document.activeElement).toBe(outside)
  outside.remove()
})

it('bedient „Zur Nachricht“ auch während einer Absicht und behält nach „Zur neuesten Nachricht“ den Fokus im Verlauf', async () => {
  const wrapper = await open()
  useComposerIntentStore(pinia).begin(first, { kind: 'ask', key: 'ask:x', subject: 'Frage', refusal: () => undefined })
  await flushPromises()
  ;(document.activeElement as HTMLElement | null)?.blur()
  await wrapper.get('.skip').trigger('click')
  expect(document.activeElement?.tagName).toBe('TEXTAREA')
  expect(document.activeElement?.closest('footer')).not.toBeNull()

  const history = wrapper.get('.history')
  vi.spyOn(history.element, 'scrollHeight', 'get').mockReturnValue(3000)
  history.element.scrollTop = 0
  await history.trigger('scroll')
  await wrapper.get('.latest').trigger('click')
  expect(history.element.scrollTop).toBe(3000)
  expect(document.activeElement).toBe(history.element)
  expect(wrapper.find('.latest').exists()).toBe(false)
  notSent()
})

it('setzt beim Streamen fertige Blöcke, ohne Folgen ans Ende, Auswahl, Suche oder Ansage zu ändern', async () => {
  conversations[first] = silent
  const wrapper = await open()
  const said: string[] = []
  const stop = watch(liveText, (text) => text && said.push(text))
  const history = wrapper.get('.history')
  const grow = (height: number) =>
    Object.defineProperty(history.element, 'scrollHeight', { value: height, configurable: true })
  grow(3000)
  history.element.scrollTop = 3000
  await history.trigger('scroll')
  const fragments = ['# Plan\n\nEins ', 'und Zwei\n\n- a\n', '- b\n\n```ts\nconst Zwei = 2\n', '```\n\nZwei']
  for (const [index, text] of fragments.entries()) {
    grow(4000 + index * 100)
    emit({ ...delta, text, sequence: 2 + index })
    await flushPromises()
    // Wer unten liest, bleibt unten, auch wenn ein Block fertig wird.
    expect(history.element.scrollTop).toBe(4000 + index * 100)
  }
  const answer = history.get('article.assistant')
  expect(answer.get('h1').text()).toBe('Plan')
  expect(answer.findAll('li').map((item) => item.text())).toEqual(['a', 'b'])
  expect(answer.get('pre code').text()).toContain('const Zwei = 2')
  expect(answer.get('.rest').text()).toBe('Zwei')
  expect(said).toEqual([])

  // Eine Auswahl im gesetzten Teil hält den Verlauf fest.
  const text = answer.get('h1').element.firstChild!
  const selection = vi
    .spyOn(document, 'getSelection')
    .mockReturnValue({ isCollapsed: false, anchorNode: text, focusNode: text } as unknown as Selection)
  grow(5000)
  emit({ ...delta, text: ' und mehr\n\nNoch', sequence: 6 })
  await flushPromises()
  expect(history.element.scrollTop).toBe(4300)
  selection.mockRestore()

  // Die Suche findet Treffer in gesetzten Blöcken wie im offenen Rest.
  await wrapper.get('.find-button').trigger('click')
  await wrapper.get('.find input').setValue('Zwei')
  await flushPromises()
  expect(wrapper.get('.find [role="status"]').text()).toBe('1 / 3')
  emit({ ...delta, text: ' Zwei', sequence: 7 })
  await flushPromises()
  expect(wrapper.get('.find [role="status"]').text()).toBe('1 / 4')

  emit({ ...run, kind: 'completed', sequence: 8 })
  await flushPromises()
  stop()
  expect(answer.find('.rest').exists()).toBe(false)
  expect(said).toEqual(['Neuer Beitrag'])
})

it('merkt den Lesepunkt in einer laufenden Antwort an ihrer Zeile, auch wenn Blöcke darin fertig werden', async () => {
  const layout: Record<string, number> = { a2: 110 }
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const row = this.dataset['row']
    const top = row ? (layout[row] ?? -1000) - (this.closest('.history')?.scrollTop ?? 0) : 0
    return { top, bottom: top + 290, left: 0, right: 0, width: 0, height: 290, x: 0, y: top } as DOMRect
  })
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(3000)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
  conversations[first] = running
  let wrapper = await open()
  const history = wrapper.get('.history')
  history.element.scrollTop = 160
  await history.trigger('scroll')
  emit({ ...delta, text: '\n\n# Titel\n\n- eins\n\nWeiter', sequence: 3 })
  await flushPromises()
  expect(history.get('article.assistant h1').text()).toBe('Titel')
  expect(history.element.scrollTop).toBe(160)
  close()

  layout['a2'] = 300
  wrapper = await open()
  expect(wrapper.get('.history').element.scrollTop).toBe(350)
})

it('zeigt die Überlegung eingeklappt, sagt sie nicht an und lässt Lesepunkt und Folgen unverändert (56)', async () => {
  conversations[first] = silent
  const wrapper = await open()
  const history = wrapper.get('.history')
  Object.defineProperty(history.element, 'scrollHeight', { value: 3000, configurable: true })
  Object.defineProperty(history.element, 'clientHeight', { value: 500, configurable: true })
  history.element.scrollTop = 1000
  await history.trigger('scroll')
  const said: string[] = []
  const stop = watch(liveText, (text) => text && said.push(text))
  const think = (text: string, sequence: number) => ({
    ...run,
    kind: 'reasoning',
    text,
    observedAt: sequence,
    sequence
  })
  emit(think('', 2))
  for (let token = 0; token < 50; token++) emit(think(' Gedanke', 3 + token))
  await flushPromises()
  const details = wrapper.get<HTMLDetailsElement>('.history details.reasoning')
  expect(details.get('summary').text()).toBe('überlegt')
  expect(details.element.open).toBe(false)
  Object.defineProperty(history.element, 'scrollHeight', { value: 4000, configurable: true })
  emit({ ...delta, text: 'Antwort', sequence: 53 })
  emit({ ...run, kind: 'completed', sequence: 54 })
  await flushPromises()
  stop()
  expect(history.element.scrollTop).toBe(1000)
  expect(details.element.open).toBe(false)
  expect(details.get('summary').text()).toBe('Überlegt · 0,1 s')
  // Angesagt wird nur die fertige Antwort, nicht die Überlegung oder ihre Fragmente.
  expect(said).toEqual(['Neuer Beitrag'])
})
