/** Was im Chatfeld zuletzt gewählt ist, steht nach einem Neustart wieder da (remote-control/545). */
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { parse } from 'valibot'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import NativeOptions from '@src/renderer/src/components/sessions/NativeOptions.vue'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { native, conversation } from '@src/shared/contract/native'
import { draftAccess, type SavedDraft } from '@src/shared/sessions/native-draft'
import { sid } from '@tests/fakes/session-id'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp, unmountLeftovers } from '@tests/unit/mount'

const sessionId = sid('0b2bcfa8-161a-4896-ae95-df56a14b722f')
type Options = NonNullable<SavedDraft['options']>
const files: Options = { model: 'm', effort: 'medium', profile: 'approval' }
const reading: Options = { ...files, profile: 'read-only' }
const last = { runId: 'alt', config: { cwd: '/repo', ...files }, result: { kind: 'completed' } }
const stored = (options?: Options, text = 'Bitte'): SavedDraft => ({
  text,
  revision: 'r1',
  quote: '',
  references: [],
  items: [],
  ...(options && { options })
})

beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
afterEach(() => {
  unmountLeftovers()
  vi.useRealTimers()
})

/** Ein Rechner mit einem gespeicherten Entwurf; `start` öffnet den Chat wie nach einem Neustart der App. */
function computer(draft: SavedDraft | undefined) {
  let saved = draft
  let isBroken = false
  const writes: SavedDraft[] = []
  const api = createFakeApi()
  const free = {
    ...{ sessionId, providerId: 'codex', accountId: 'local', threadId: 'thread', sequence: 0, phase: 'free' },
    lastRun: last
  }
  api.answer(native.snapshot, () => ({
    value: { ...parse(conversation, { snapshot: free, history: [] }), ...(saved && { draft: saved }) }
  }))
  const efforts = ['low', 'medium', 'high']
  api.answer(native.capabilities, () => ({
    value: {
      version: '1',
      models: ['m', 'n'].map((id) => ({ id, efforts, defaultEffort: 'medium' })),
      profiles: ['read-only', 'approval', 'workspace'],
      features: Object.fromEntries(
        ['stream', 'sandbox', 'file-approval', 'command-approval', 'workspace-write'].map((name) => [
          name,
          'confirmed' as const
        ])
      )
    }
  }))
  api.answer(native.saveDraft, ({ previous, draft }) => {
    if (isBroken) return { reason: 'failed' }
    if (previous !== (saved?.revision ?? null)) return { reason: 'busy' }
    writes.push(draft)
    saved = draft
    return { value: true }
  })
  async function start(pinia = createPinia()) {
    const { wrapper } = mountWithApp(NativeChat, { pinia, api, props: { sessionId, title: 'Wahl' } })
    const settle = async () => {
      await flushPromises()
      await vi.dynamicImportSettled()
      await vi.advanceTimersByTimeAsync(200)
      await flushPromises()
    }
    await settle()
    const shown = () => wrapper.getComponent(NativeOptions).props('modelValue')
    async function choose(options: Options) {
      // Den Zugriff über das Menü wie der Nutzer: Nur dort gilt er als gewählt (remote-control/546).
      if (options.profile === shown().profile)
        wrapper.getComponent(NativeOptions).vm.$emit('update:modelValue', options)
      else await pick({ wrapper, settle }, options.profile)
      await settle()
    }
    return { wrapper, shown, choose, settle, api, pinia, draft: useNativeChatStore(pinia).draftFor(sessionId) }
  }
  return {
    start,
    writes,
    saved: () => saved,
    breaks: (now: boolean) => (isBroken = now),
    replace: (by: SavedDraft) => (saved = by)
  }
}

it.each<[string, Options]>([
  ['„Nur lesen“', reading],
  ['ein anderer Aufwand', { ...files, effort: 'high' }],
  ['ein anderes Modell', { ...files, model: 'n' }]
])('%s nach gesichertem Text gilt nach dem Neustart weiter', async (_, choice) => {
  const { start, saved } = computer(stored(files))
  const before = await start()
  expect(before.shown()).toEqual(files)
  await before.choose(choice)
  before.wrapper.unmount()
  expect(saved()).toMatchObject({ text: 'Bitte', options: choice })
  expect((await start()).shown()).toEqual(choice)
})

it('auch ohne Text: Der letzte Lauf durfte mehr, die Wahl danach nicht', async () => {
  const { start } = computer(undefined)
  const before = await start()
  expect(before.shown()).toEqual(files)
  await before.choose(reading)
  before.wrapper.unmount()
  expect((await start()).shown()).toEqual(reading)
})

it('auch wenn die App gleich nach der Wahl schließt', async () => {
  const { start, saved } = computer(stored(files))
  const { wrapper } = await start()
  wrapper.getComponent(NativeOptions).vm.$emit('update:modelValue', reading)
  await flushPromises()
  window.dispatchEvent(new Event('pagehide'))
  await flushPromises()
  expect(saved()?.options).toEqual(reading)
})

it.each([
  ['ohne Entwurf', undefined],
  ['zu einem Entwurf ohne Wahl', stored()],
  ['zu einer gespeicherten Wahl', stored(reading)],
  ['zu einem Modell, das es nicht mehr gibt', stored({ ...reading, model: 'weg' })]
])('nachgeladene Vorgaben %s ergeben keine neue Fassung', async (_, draft) => {
  const { start, writes, saved } = computer(draft)
  const { shown } = await start()
  expect(shown()).toMatchObject({ model: 'm' })
  expect(writes).toEqual([])
  expect(saved()).toBe(draft)
})

it('hin und zurück gewählt steht wieder die erste Wahl da', async () => {
  const { start, saved } = computer(stored(files))
  const { choose } = await start()
  await choose(reading)
  await choose(files)
  expect(saved()?.options).toEqual(files)
})

it('ließ sich die Wahl nicht sichern, gilt beim nächsten Öffnen die engere', async () => {
  const { start, breaks, saved } = computer(stored(files))
  const before = await start()
  breaks(true)
  await before.choose(reading)
  before.wrapper.unmount()
  breaks(false)
  expect((await start(before.pinia)).shown()).toEqual(reading)
  expect(saved()?.options).toEqual(reading)
  expect(draftAccess(saved()!)).toEqual({ profile: 'read-only' })
})

it('ließ sich eine weitere Wahl nicht sichern, bleibt es bei der gesicherten engeren', async () => {
  const { start, breaks } = computer(stored(reading))
  const before = await start()
  breaks(true)
  await before.choose(files)
  before.wrapper.unmount()
  breaks(false)
  expect((await start(before.pinia)).shown()).toEqual(reading)
})

it('eine anderswo gesicherte Wahl gilt auch hier, wenn hier nichts offen war', async () => {
  const { start, replace, writes } = computer(stored(reading))
  const before = await start()
  before.wrapper.unmount()
  replace({ ...stored(files), revision: 'r2' })
  expect((await start(before.pinia)).shown()).toEqual(files)
  expect(writes).toEqual([])
})

it.each([
  ['ohne gespeicherten Entwurf', undefined],
  ['mit einem Entwurf ohne Wahl', stored(undefined, '')]
])('ließ sich die Wahl nicht sichern, holt das nächste Öffnen es nach: %s', async (_, draft) => {
  const { start, breaks, saved } = computer(draft)
  const before = await start()
  breaks(true)
  await before.choose(reading)
  before.wrapper.unmount()
  breaks(false)
  await start(before.pinia)
  expect(saved()?.options).toEqual(reading)
})

it('ein Schließen noch vor dem ersten Stand vergisst die ungesicherte Wahl nicht', async () => {
  const { start, breaks } = computer(stored(files))
  const before = await start()
  breaks(true)
  await before.choose(reading)
  before.wrapper.unmount()
  const { wrapper } = mountWithApp(NativeChat, {
    pinia: before.pinia,
    api: before.api,
    props: { sessionId, title: 'Wahl' }
  })
  wrapper.unmount()
  breaks(false)
  expect((await start(before.pinia)).shown()).toEqual(reading)
})

it('wer bei zwei Fassungen den eigenen Text behält, bekommt damit nicht mehr Zugriff', async () => {
  const { start, replace, saved } = computer(stored(files))
  const before = await start()
  before.wrapper.unmount()
  replace({ ...stored(reading, 'Anderer Text'), revision: 'r2' })
  const after = await start(before.pinia)
  await after.wrapper.get('.queue .local').trigger('click')
  await after.settle()
  expect(after.draft.text).toBe('Bitte')
  expect(after.shown()).toEqual(reading)
  expect(saved()?.options).toEqual(reading)
  expect(draftAccess(saved()!)).toBe('unclear')
})

/** Wählt im Menü der Berechtigungen, wie der Nutzer. */
async function pick({ wrapper, settle }: { wrapper: VueWrapper; settle: () => Promise<void> }, key: string) {
  await wrapper.get('.native-options .access').trigger('click')
  await wrapper.get('[data-option="' + key + '"]').trigger('click')
  await settle()
}

it('„Arbeitsordner“ gewählt: Auf der Platte liest das Feld nur, die Wahl ist daran zu erkennen (546)', async () => {
  const { start, saved } = computer(stored(files))
  const before = await start()
  await pick(before, 'workspace')
  expect(saved()?.options?.profile).toBe('read-only')
  expect(draftAccess(saved()!)).toEqual({ profile: 'workspace' })
  before.wrapper.unmount()
  // Der Neustart und weiterer Text ändern daran nichts; gewählt hat der Nutzer seitdem nicht.
  const after = await start()
  expect(after.shown()?.profile).toBe('read-only')
  after.draft.text = 'Mehr'
  await after.settle()
  expect(saved()?.text).toBe('Mehr')
  expect(draftAccess(saved()!)).toEqual({ profile: 'workspace' })
  // Auch wenn „Nur lesen“ schon dasteht: Ausdrücklich gewählt gilt es.
  await pick(after, 'read-only')
  expect(draftAccess(saved()!)).toEqual({ profile: 'read-only' })
})

it('ein alter Entwurf mit „Nur lesen“ bleibt unklar, bis der Nutzer wählt (546)', async () => {
  const { start, saved } = computer(stored(reading))
  const chat = await start()
  chat.draft.text = 'Mehr'
  await chat.settle()
  expect(saved()?.text).toBe('Mehr')
  expect(draftAccess(saved()!)).toBe('unclear')
  await pick(chat, 'read-only')
  expect(draftAccess(saved()!)).toEqual({ profile: 'read-only' })
})

it('Text ohne eine Wahl hält fest, dass der Nutzer nichts gewählt hat (546)', async () => {
  const { start, saved } = computer(undefined)
  const chat = await start()
  chat.draft.text = 'Hallo'
  await chat.settle()
  expect(saved()?.options).toBeDefined()
  expect(draftAccess(saved()!)).toBeUndefined()
})

it('nach einem Auftrag mit „Arbeitsordner“ fällt das Feld von selbst zurück, gewählt bleibt es (546)', async () => {
  const { start, saved } = computer(stored(files))
  const chat = await start()
  const sent = vi.fn()
  chat.api.answer(native.start, (input) => {
    sent(input.options.profile)
    const config = { cwd: '/repo', ...input.options }
    const snapshot = {
      ...{ sessionId, providerId: 'codex', accountId: 'local', threadId: 'thread', sequence: 2, phase: 'free' },
      lastRun: { runId: 'neu', config, result: { kind: 'completed' } }
    }
    return { value: parse(conversation, { snapshot, history: [] }) }
  })
  await pick(chat, 'workspace')
  await chat.wrapper.get('textarea').trigger('keydown', { key: 'Enter' })
  await chat.settle()
  expect(sent).toHaveBeenCalledExactlyOnceWith('workspace')
  expect(chat.shown()?.profile).toBe('read-only')
  expect(saved()?.text).toBe('')
  expect(draftAccess(saved()!)).toEqual({ profile: 'workspace' })
})

it('„Planen“ ist keine Wahl für danach (546)', async () => {
  const { start, saved } = computer(stored(files))
  const chat = await start()
  await pick(chat, 'workspace')
  await pick(chat, 'plan')
  expect(saved()?.planning).toBe(true)
  expect(draftAccess(saved()!)).toEqual({ profile: 'workspace' })
})

it('einen Entwurf mit festgehaltener Wahl nur zu öffnen, schreibt nichts (546)', async () => {
  const { start, writes } = computer({ ...stored(reading), revision: 'workspace:r1' })
  const chat = await start()
  expect(chat.draft.access).toEqual({ profile: 'workspace' })
  expect(writes).toEqual([])
})
