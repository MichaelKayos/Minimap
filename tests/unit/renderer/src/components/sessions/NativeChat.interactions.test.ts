// native-agent-sessions/47: Interaktionen im nativen Chat und Absichten im Composer. Chat und Übersicht teilen ID,
// Fassung und eigenen Entwurf; der Nachrichtenentwurf mit Anhängen bleibt neben einer Absicht unberührt.
import blocks from '@fixtures/native-agent-sessions/interaction-blocks.json'
import { flushPromises } from '@vue/test-utils'
import * as v from 'valibot'
import { afterEach, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { interactions as interactionContract } from '@src/shared/contract/interactions'
import { conversation } from '@src/shared/contract/native'
import type { FrameItem } from '@src/shared/interactions/frame'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { useViewStore } from '@src/renderer/src/stores/view'
import { sid } from '@tests/fakes/session-id'

const sessionId = sid('0b2bcfa8-161a-4896-ae95-df56a14b722f')
const config = { cwd: '/repo', model: 'm', effort: null, profile: 'read-only' }
const base = {
  sessionId,
  providerId: 'fake',
  accountId: 'local',
  threadId: 'thread',
  sequence: 0,
  lastRun: null,
  phase: 'free'
}
const run = { sessionId, runId: 'run' }
const free = v.parse(conversation, { snapshot: base, history: [] })
const withBlock = v.parse(conversation, {
  snapshot: { ...base, sequence: 3 },
  history: [
    {
      commandId: '1',
      prompt: 'Plane',
      events: [
        { ...run, kind: 'started', config, sequence: 1 },
        { ...run, kind: 'block', sequence: 2, block: blocks.decision },
        { ...run, kind: 'completed', sequence: 3 }
      ]
    }
  ]
})
const question = {
  id: 'nav',
  text: 'Welche Navigation?',
  options: [
    { id: 'side', label: 'Seitenleiste' },
    { id: 'top', label: 'Kopfleiste' }
  ]
}
const decision: FrameItem = {
  interactionId: 'layout-choice',
  version: 2,
  title: 'Navigation',
  sessionId,
  state: 'pending',
  question,
  draft: 'top'
}
const quiz: FrameItem = {
  interactionId: 'delivery-quiz',
  version: 1,
  title: 'Zustellung',
  sessionId,
  state: 'pending',
  purpose: 'quiz',
  question: { id: 'q', options: [] }
}

const mounts: { unmount(): void }[] = []
afterEach(() => {
  for (const mount of mounts.splice(0)) mount.unmount()
})

async function open(
  value = free,
  items: FrameItem[] = [decision],
  observing = false,
  interactions: 'confirmed' | 'unconfirmed' | 'unsupported' = 'unconfirmed'
) {
  const start = vi.fn().mockResolvedValue({ value: free })
  const result = mountWithApp(NativeChat, {
    attach: true,
    props: { sessionId, title: 'Test' },
    api: {
      native: {
        snapshot: vi.fn().mockResolvedValue({ value: observing ? { ...value, observing: true } : value }),
        start,
        capabilities: vi.fn().mockResolvedValue({
          value: {
            models: [{ id: 'm', efforts: [], defaultEffort: null }],
            profiles: ['read-only', 'workspace'],
            features: { stream: 'confirmed', references: 'confirmed', interactions },
            version: '1'
          }
        })
      }
    }
  })
  mounts.push(result.wrapper)
  const store = useInteractionsStore(result.pinia)
  store.items = items
  await flushPromises()
  return { ...result, start, store }
}
const card = (wrapper: Awaited<ReturnType<typeof open>>['wrapper'], id: string) =>
  wrapper.get(`[data-interaction="${id}"]`)
const button = (scope: { findAll(selector: string): { text(): string }[] }, label: string) =>
  scope.findAll('button').find((one) => one.text() === label) as unknown as {
    trigger(event: string): Promise<void>
    attributes(name: string): string | undefined
  }

it('zeigt jede Interaktion der Session einmal, mit derselben ID und Fassung wie die Übersicht', async () => {
  const { wrapper } = await open(free, [decision, quiz, { ...quiz, interactionId: 'other', sessionId: sid('s2') }])
  const shown = wrapper.findAll('[data-interaction]')
  expect(shown.map((one) => [one.attributes('data-interaction'), one.attributes('data-version')])).toEqual([
    ['layout-choice', '2'],
    ['delivery-quiz', '1']
  ])
  expect(card(wrapper, 'layout-choice').text()).toContain('Kopfleiste · Gewählt')
  expect(card(wrapper, 'delivery-quiz').text()).toContain('Quiz')
})

it('verankert einen Interaktionsblock an seiner Stelle und zeigt ihn nicht noch einmal am Ende', async () => {
  const { wrapper } = await open(withBlock, [{ ...decision, version: 3 }])
  const shown = wrapper.findAll('[data-interaction="layout-choice"]')
  expect(shown).toHaveLength(1)
  expect(shown[0]!.element.closest('.native-block')).not.toBeNull()
  expect(shown[0]!.text()).toContain('Neue Version 3')
})

it('zeigt ohne laufende Erweiterung nur die Textalternative und kein „Interaktiv darstellen“', async () => {
  const { wrapper, pinia } = await open(withBlock)
  usePluginSlotsStore(pinia).parts = []
  await flushPromises()
  expect(wrapper.find('[data-interaction]').exists()).toBe(false)
  expect(wrapper.text()).toContain(blocks.decision.alt)
  await wrapper.get('.add').trigger('click')
  await flushPromises()
  expect(wrapper.find('.picker').exists()).toBe(true)
  expect(button(wrapper, 'Interaktiv darstellen …')).toBeUndefined()
})

it('bietet kein „Interaktiv darstellen“, wenn der Anbieter den Server nicht annimmt (Codex, Ticket 41)', async () => {
  const { wrapper } = await open(free, [decision], false, 'unsupported')
  await wrapper.get('.add').trigger('click')
  await flushPromises()
  expect(wrapper.find('.picker').exists()).toBe(true)
  expect(button(wrapper, 'Interaktiv darstellen …')).toBeUndefined()
  expect(wrapper.find('[data-interaction="layout-choice"]').exists()).toBe(true)
})

it('stellt nach einer Rückfrage mit Escape den alten Entwurf samt Anhängen wieder her', async () => {
  const { wrapper, pinia, start } = await open()
  const draft = useNativeChatStore(pinia).draftFor(sessionId)
  draft.text = 'Alter Entwurf'
  draft.attachments = [new File(['x'], 'Notiz.md')]
  await flushPromises()
  await button(card(wrapper, 'layout-choice'), 'Rückfrage').trigger('click')
  await flushPromises()
  const field = wrapper.get('.native-intent textarea')
  expect(document.activeElement).toBe(field.element)
  expect(wrapper.text()).toContain('Rückfrage · Navigation')
  await field.setValue('Gilt das mobil?')
  await field.trigger('keydown', { key: 'Escape' })
  await flushPromises()
  expect(wrapper.find('.native-intent').exists()).toBe(false)
  expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('Alter Entwurf')
  expect(draft.attachments.map((file) => file.name)).toEqual(['Notiz.md'])
  expect(document.activeElement).toBe(wrapper.get('textarea').element)
  expect(start).not.toHaveBeenCalled()
})

it('sendet eine Rückfrage nur mit den freigegebenen Feldern, lesend und ohne den Entwurf', async () => {
  const { wrapper, pinia, start, store } = await open()
  const draft = useNativeChatStore(pinia).draftFor(sessionId)
  draft.text = 'Alter Entwurf'
  // Der Entwurf darf schreiben und eine Shell nutzen; die Rückfrage nimmt davon nichts mit.
  draft.options = { ...draft.options!, profile: 'workspace', shell: true }
  store.draftOwn('layout-choice', 'Privater Entwurf')
  await flushPromises()
  await button(card(wrapper, 'layout-choice'), 'Rückfrage').trigger('click')
  await flushPromises()
  const field = wrapper.get('.native-intent textarea')
  await field.setValue('Gilt das mobil?')
  expect(wrapper.get('.native-intent blockquote').text()).toContain('Gilt das mobil?')
  await field.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(start).toHaveBeenCalledOnce()
  const input = start.mock.calls[0]![0]
  expect(input.prompt).toContain('layout-choice')
  expect(input.prompt).toContain('Gilt das mobil?')
  for (const hidden of ['Kopfleiste', 'top', 'Privater Entwurf', 'Alter Entwurf'])
    expect(input.prompt).not.toContain(hidden)
  expect(input.options.profile).toBe('read-only')
  expect(input.options).not.toHaveProperty('shell')
  expect(input.references).toEqual([])
  expect(draft.text).toBe('Alter Entwurf')
  expect(draft.options).toMatchObject({ profile: 'workspace', shell: true })
})

it('prüft die Bindung beim Senden erneut: Eine neue Fassung hält die Rückfrage samt Text auf', async () => {
  const { wrapper, start, store } = await open()
  await button(card(wrapper, 'layout-choice'), 'Rückfrage').trigger('click')
  await flushPromises()
  const field = wrapper.get('.native-intent textarea')
  await field.setValue('Und jetzt?')
  store.items = [{ ...decision, version: 3 }]
  await flushPromises()
  await field.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(start).not.toHaveBeenCalled()
  expect(wrapper.get('.native-intent').text()).toContain('Neue Version')
  expect((wrapper.get('.native-intent textarea').element as HTMLTextAreaElement).value).toBe('Und jetzt?')
})

it('übernimmt eine eigene Antwort mit Enter nur in den gemeinsamen lokalen Entwurf und vergibt keine Rechte', async () => {
  const { wrapper, api, start, store } = await open()
  await button(card(wrapper, 'layout-choice'), 'Eigene Antwort').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Nur im Entwurf')
  const field = wrapper.get('.native-intent textarea')
  await field.setValue('Beides, je nach Breite')
  await field.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(store.ownDrafts['layout-choice']).toBe('Beides, je nach Breite')
  expect(api.interactions.send).not.toHaveBeenCalled()
  expect(api.native.answer).not.toHaveBeenCalled()
  expect(start).not.toHaveBeenCalled()
  expect(card(wrapper, 'layout-choice').text()).toContain('Beides, je nach Breite')
})

it('lässt beim Beobachten nur lesen: keine Antwort und keine Rückfrage', async () => {
  const { wrapper } = await open(free, [decision], true)
  const shown = card(wrapper, 'layout-choice')
  expect(shown.text()).toContain('Nur lesen')
  expect(button(shown, 'Ablehnen')).toBeUndefined()
  expect(button(shown, 'Rückfrage').attributes('disabled')).toBeDefined()
})

it('bietet „Interaktiv darstellen“ im Plus-Menü mit Vorschau genau des gesendeten Texts', async () => {
  const { wrapper, pinia, start } = await open()
  const draft = useNativeChatStore(pinia).draftFor(sessionId)
  draft.text = 'Bleibt'
  await wrapper.get('.add').trigger('click')
  await flushPromises()
  await button(wrapper, 'Interaktiv darstellen …').trigger('click')
  await flushPromises()
  const preview = wrapper.get('.native-intent blockquote').text()
  expect(preview).toContain('Navigation')
  expect(document.activeElement).toBe(wrapper.get('.native-intent .send').element)
  await wrapper.get('.native-intent .send').trigger('click')
  await flushPromises()
  expect(start.mock.calls[0]![0]).toMatchObject({ prompt: preview, options: { profile: 'read-only' } })
  expect(draft.text).toBe('Bleibt')
})

it('nimmt einer Eingabe den Fokus nicht, wenn eine neue Seite im Gespräch eintrifft', async () => {
  const { wrapper, store } = await open(free, [])
  const field = wrapper.get('textarea')
  ;(field.element as HTMLTextAreaElement).focus()
  await field.setValue('Ich schreibe')
  store.items = [decision]
  await flushPromises()
  expect(wrapper.find('[data-interaction="layout-choice"]').exists()).toBe(true)
  expect(document.activeElement).toBe(field.element)
})

// Kriterium 1: Antworten und Ablehnen gehen aus der Karte im Chat, gebunden an ID und gezeigte Fassung, ohne Wechsel
// in die Übersicht und ohne Nachricht an die Session.
it('beantwortet und lehnt eine Interaktion direkt aus der Chat-Karte ab, gebunden an ID und Fassung', async () => {
  const { draft: _draft, ...rest } = decision
  const second: FrameItem = { ...rest, interactionId: 'theme-choice', version: 4, title: 'Farbschema' }
  const { wrapper, api, start, store, pinia } = await open(free, [decision, second])
  // Über den Vertrag: Anfrage und Antwort werden gegen ihre Schemas geprüft.
  api.answer(interactionContract.send, (request) => ({
    ...(store.items.find((one) => one.interactionId === request.interactionId) ?? decision),
    state: request.action === 'decline' ? 'declined' : 'answered'
  }))
  await button(card(wrapper, 'layout-choice'), 'Senden').trigger('click')
  await flushPromises()
  await button(card(wrapper, 'theme-choice'), 'Ablehnen').trigger('click')
  await flushPromises()
  expect(api.interactions.send.mock.calls.map(([request]) => request)).toEqual([
    expect.objectContaining({ interactionId: 'layout-choice', version: 2, action: 'send', optionId: 'top' }),
    expect.objectContaining({ interactionId: 'theme-choice', version: 4, action: 'decline' })
  ])
  expect(store.items.map((one) => one.state)).toEqual(['answered', 'declined'])
  // Erledigt verlassen beide das Ende des Verlaufs; offen bleibt nichts zum erneuten Senden.
  expect(wrapper.find('[data-interaction]').exists()).toBe(false)
  expect(store.chosen).toBeUndefined()
  expect(useViewStore(pinia).page).not.toBe('decisions')
  expect(start).not.toHaveBeenCalled()
})

it('öffnet die Großansicht mit derselben Frage und merkt den Rücksprung in die Session', async () => {
  const { wrapper, store } = await open()
  await button(card(wrapper, 'layout-choice'), 'Großansicht öffnen').trigger('click')
  await flushPromises()
  expect(store.chosen).toBe('layout-choice')
  expect(store.returnTo).toEqual({ sessionId, interactionId: 'layout-choice' })
})

it('gibt nach dem Rücksprung aus der Großansicht der auslösenden Karte den Fokus zurück', async () => {
  const { wrapper, store } = await open(free, [])
  store.returning = 'layout-choice'
  store.items = [decision]
  await flushPromises()
  expect(document.activeElement).toBe(card(wrapper, 'layout-choice').get('.open').element)
  expect(store.returning).toBeUndefined()
})

it('hält zwei offene Seiten getrennt: Eine Rückfrage an die zweite verwirft den Text der ersten nicht', async () => {
  const { draft: _draft, ...rest } = decision
  const second: FrameItem = { ...rest, interactionId: 'theme-choice', title: 'Farbschema' }
  const { wrapper, start } = await open(free, [decision, second])
  await button(card(wrapper, 'layout-choice'), 'Rückfrage').trigger('click')
  await flushPromises()
  await wrapper.get('.native-intent textarea').setValue('Zur Navigation')
  await button(card(wrapper, 'theme-choice'), 'Rückfrage').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Rückfrage · Farbschema')
  expect((wrapper.get('.native-intent textarea').element as HTMLTextAreaElement).value).toBe('')
  await wrapper.get('.native-intent textarea').setValue('Zum Farbschema')
  await button(card(wrapper, 'layout-choice'), 'Rückfrage').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Rückfrage · Navigation')
  expect((wrapper.get('.native-intent textarea').element as HTMLTextAreaElement).value).toBe('Zur Navigation')
  expect(wrapper.get('.native-intent blockquote').text()).toContain('layout-choice')
  expect(wrapper.get('.native-intent blockquote').text()).not.toContain('theme-choice')
  expect(start).not.toHaveBeenCalled()
})

// agent-driven-interactions/07, Kriterium 3: Quiz und Bericht öffnen aus der Karte ihrer eigenen Session.
it('öffnet Bericht und Quiz aus ihrer Session in der Großansicht, jeweils mit Rücksprung in diese Session', async () => {
  const report: FrameItem = {
    interactionId: 'release-report',
    version: 1,
    title: 'Release-Bericht',
    sessionId,
    state: 'published',
    purpose: 'report',
    question: { id: 'q', options: [] }
  }
  const foreign: FrameItem = { ...report, interactionId: 'foreign-report', sessionId: sid('s2') }
  const { wrapper, store, pinia } = await open(free, [report, quiz, foreign])
  expect(wrapper.find('[data-interaction="foreign-report"]').exists()).toBe(false)
  await button(card(wrapper, 'release-report'), 'Großansicht öffnen').trigger('click')
  await flushPromises()
  expect(store.chosen).toBe('release-report')
  expect(store.returnTo).toEqual({ sessionId, interactionId: 'release-report' })
  expect(useViewStore(pinia).page).toBe('decisions')
  await button(card(wrapper, 'delivery-quiz'), 'Großansicht öffnen').trigger('click')
  await flushPromises()
  expect(store.chosen).toBe('delivery-quiz')
  expect(store.returnTo).toEqual({ sessionId, interactionId: 'delivery-quiz' })
})

// agent-driven-interactions/18, Kriterium 4: Die Rückfrage zu einer Markierung nennt Frage, Fassung und Fundstelle,
// hat ihr eigenes Feld neben dem Nachrichtenentwurf und überträgt keine anderen lokalen Antworten.
it('stellt eine Rückfrage zur Fundstelle einer Markierung, ohne Auswahl, Kommentar oder Entwurf mitzusenden', async () => {
  const marked: FrameItem = {
    ...decision,
    annotations: [{ eventId: 'm1', version: 2, anchor: { kind: 'section', sectionId: 'side' }, comment: 'Zu schmal' }]
  }
  const { wrapper, pinia, start, store } = await open(free, [marked])
  const draft = useNativeChatStore(pinia).draftFor(sessionId)
  draft.text = 'Alter Entwurf'
  store.draftOwn('layout-choice', 'Privater Entwurf')
  await flushPromises()
  // Erst eine Rückfrage zur ganzen Frage mit eigenem Text: Sie bleibt neben der zur Fundstelle erhalten.
  await button(card(wrapper, 'layout-choice').get('.actions'), 'Rückfrage').trigger('click')
  await flushPromises()
  await wrapper.get('.native-intent textarea').setValue('Zur Frage')
  await button(card(wrapper, 'layout-choice').get('.marker'), 'Rückfrage').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Rückfrage · Navigation · Version 2 · side')
  const field = wrapper.get('.native-intent textarea')
  expect((field.element as HTMLTextAreaElement).value).toBe('')
  await field.setValue('Wie breit?')
  await field.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(start).toHaveBeenCalledOnce()
  const prompt: string = start.mock.calls[0]![0].prompt
  for (const shown of ['layout-choice', 'Fassung 2', 'Welche Navigation?', 'Fundstelle: Version 2 · side'])
    expect(prompt).toContain(shown)
  expect(prompt).toContain('Wie breit?')
  for (const hidden of ['Kopfleiste', 'Zu schmal', 'Privater Entwurf', 'Alter Entwurf', 'Zur Frage'])
    expect(prompt).not.toContain(hidden)
  expect(draft.text).toBe('Alter Entwurf')
  await button(card(wrapper, 'layout-choice').get('.actions'), 'Rückfrage').trigger('click')
  await flushPromises()
  expect((wrapper.get('.native-intent textarea').element as HTMLTextAreaElement).value).toBe('Zur Frage')
})
