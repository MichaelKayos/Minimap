import { flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { conversation, type NativeDraft } from '@src/shared/contract/native'
import { nativeEvent } from '@src/shared/sessions/native-session'

const sessionId = '338c78d8-15cd-4ce0-95ad-c5cf05580c77'
const config = { cwd: '/repo', model: 'test', profile: 'read-only', effort: null }
function running(runId: string, sequence: number, commandId: string) {
  return parse(conversation, {
    snapshot: {
      sessionId,
      phase: 'active',
      providerId: 'fake',
      accountId: 'user',
      threadId: 'thread',
      sequence,
      runId,
      config,
      pending: [],
      lastRun: null
    },
    history: [{ commandId, prompt: 'Auftrag', events: [{ sessionId, kind: 'started', runId, sequence, config }] }]
  })
}
const first = running('a', 1, 'start')
let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function setup(saved?: object, earlyText = '', initial = first) {
  const saveDraft = vi.fn().mockResolvedValue({ value: true })
  const start = vi.fn(async ({ commandId }: Pick<NativeDraft, 'commandId'>) => ({ value: running('b', 3, commandId) }))
  const { wrapper, api } = mountWithApp(NativeChat, {
    props: { sessionId: first.snapshot.sessionId, title: 'Test' },
    api: {
      native: {
        saveDraft,
        steer: vi.fn().mockResolvedValue({ value: true }),
        snapshot: vi.fn().mockResolvedValue({ value: { ...initial, draft: saved } }),
        capabilities: vi.fn().mockResolvedValue({
          value: {
            version: '1',
            profiles: ['read-only'],
            features: { stream: 'confirmed', steer: 'confirmed' },
            models: [{ id: 'test', defaultEffort: null, efforts: [] }]
          }
        }),
        replay: vi
          .fn()
          .mockResolvedValue({ value: { events: [{ sessionId, runId: 'a', kind: 'completed', sequence: 2 }] } }),
        start
      }
    }
  })
  mounted = wrapper
  if (earlyText) useNativeChatStore().draftFor(first.snapshot.sessionId).text = earlyText
  await flushPromises()
  const draft = useNativeChatStore().draftFor(first.snapshot.sessionId)
  async function add(text: string) {
    await wrapper.get('form textarea').setValue(text)
    await wrapper.get('.enqueue').trigger('click')
  }
  function emit(kind: string, fields: object = {}) {
    const event = { sessionId, runId: 'a', sequence: 2, kind, ...fields }
    // Ein Ereignis ohne Lauf kennt das Feld nicht.
    if (event.runId === undefined) Reflect.deleteProperty(event, 'runId')
    api.emitFor('native.updated', sessionId, parse(nativeEvent, event))
  }
  return { wrapper, api, add, emit, start, draft, saveDraft }
}

it('sendet die Folgeaufträge nach jedem bestätigten Abschluss genau einmal und behält den neuen Entwurf', async () => {
  const { draft, add, emit, start } = await setup()
  draft.quote = 'Zitat'
  draft.references.push({ kind: 'skill', id: 'test' }, { kind: 'attachment', name: 'test.txt' })
  draft.attachments.push(new File(['Text'], 'test.txt'))
  await add('/test Zuerst')
  await add('Danach')
  draft.text = 'Später'
  draft.options = { model: 'anderes', profile: 'approval', effort: null }
  expect(start).not.toHaveBeenCalled()
  emit('completed')
  emit('completed')
  await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
  await flushPromises()
  expect(start.mock.calls[0]?.[0]).toMatchObject({
    prompt: '/test Zuerst',
    after: { runId: 'a', sequence: 2 },
    options: { model: 'test', profile: 'read-only' },
    attachments: [{ name: 'test.txt', text: 'Text' }],
    references: [
      { kind: 'skill', id: 'test' },
      { kind: 'attachment', name: 'test.txt' },
      { kind: 'quote', text: 'Zitat' }
    ]
  })
  emit('completed', { runId: 'b', sequence: 4 })
  await flushPromises()
  expect(start).toHaveBeenCalledTimes(2)
  expect(start.mock.calls[1]?.[0]).toMatchObject({
    prompt: 'Danach',
    references: [],
    after: { runId: 'b', sequence: 4 }
  })
  expect(draft).toMatchObject({
    text: 'Später',
    options: { model: 'anderes' },
    queue: { items: [] }
  })
})

it.each([
  ['interrupted', {}],
  ['failed', { reason: 'failed', reusable: true }],
  ['resolved', { requestId: 'q', actionId: 'x', decision: 'deny' }],
  ['tool', { tool: { action: 'command', actionId: 'x', provenance: 'provider', status: 'failed' } }]
] as const)('pausiert bei %s und behält die Nachricht', async (kind, fields) => {
  const { add, emit, draft, start } = await setup()
  await add('Warten')
  emit(kind, fields)
  await flushPromises()
  expect(draft.queue).toMatchObject({ waiting: null, items: [{ text: 'Warten' }] })
  expect(start).not.toHaveBeenCalled()
})

it('pausiert, wenn der Chat schließt, und behält die Nachricht', async () => {
  const { add, emit, draft, start } = await setup()
  await add('Warten')
  emit('closed', { runId: undefined })
  await flushPromises()
  expect(draft.queue).toMatchObject({ waiting: null, items: [{ text: 'Warten' }] })
  expect(start).not.toHaveBeenCalled()
})

it.each(['unknown', 'interrupted', 'declined', 'skipped'])(
  'sendet nach Werkzeugstatus %s trotz Abschluss nichts',
  async (status) => {
    const { add, emit, draft, start } = await setup()
    await add('Später')
    emit('tool', { tool: { action: 'command', actionId: 'x', provenance: 'provider', status } })
    emit('completed', { sequence: 3 })
    await flushPromises()
    expect(start).not.toHaveBeenCalled()
    expect(draft.queue).toMatchObject({ waiting: null, items: [{ text: 'Später' }] })
  }
)

it('sendet bei einem nachgeholten Abschluss oder Verbindungsverlust nichts', async () => {
  const { add, api, emit, start, draft } = await setup()
  await add('Später')
  emit('completed', { sequence: 3 })
  await flushPromises()
  api.emitFor('native.updated', sessionId, parse(nativeEvent, { sessionId, sequence: 3, kind: 'connection-lost' }))
  await flushPromises()
  expect(start).not.toHaveBeenCalled()
  expect(draft.queue.waiting).toBeNull()
})

it('erlaubt nach unklarem Start nur einen ausdrücklichen neuen Auftrag, auch nach einer Änderung', async () => {
  const { wrapper, emit, add, start } = await setup()
  start.mockImplementationOnce(vi.fn().mockResolvedValue({ reason: 'unclear' }))
  await add('Alt')
  await add('Entfernen')
  await wrapper.findAll('.queue .remove')[1]!.trigger('click')
  emit('completed')
  await flushPromises()
  expect(wrapper.get('.queue [role=alert]').text()).toContain('nicht bestätigt')
  await wrapper.get('.queue .edit').trigger('click')
  await wrapper.get('.queue textarea').setValue('Neu')
  await wrapper.get('.queue .apply').trigger('click')
  expect(start).toHaveBeenCalledOnce()
  await wrapper.get('.queue .next').trigger('click')
  await flushPromises()
  expect(start.mock.calls[1]?.[0]).toMatchObject({ prompt: 'Neu' })
  expect(start.mock.calls[0]?.[0].commandId).not.toEqual(start.mock.calls[1]?.[0].commandId)
  expect(wrapper.find('.queue li').exists()).toBe(false)
})

it('lenkt ausdrücklich um und behält den Text bei Ablehnung', async () => {
  const { wrapper, api, start, draft } = await setup()
  await wrapper.get('form textarea').setValue('Bitte warten')
  api.native.steer.mockResolvedValueOnce({ reason: 'busy' })
  await wrapper.get('.steer').trigger('click')
  await flushPromises()
  expect(draft.text).toBe('Bitte warten')
  expect(wrapper.get('.queue [role=alert]').text()).toContain('Korrektur')
  await wrapper.get('.steer').trigger('click')
  await flushPromises()
  expect(api.native.steer).toHaveBeenCalledWith({ sessionId, runId: 'a', text: 'Bitte warten' })
  expect(start).not.toHaveBeenCalled()
  expect(draft.text).toBe('')
})
it('sendet mit Einzelfreigaben von selbst weiter, auch über eine beantwortete Rückfrage hinweg', async () => {
  const { draft, add, emit, start } = await setup()
  draft.options = { model: 'test', profile: 'approval', shell: true, effort: null }
  await add('Danach')
  const target = { requestId: 'q', actionId: 'x' }
  emit('requested', { request: { ...target, subject: 'npm test', kind: 'command' } })
  emit('resolved', { sequence: 3, ...target, decision: 'approve' })
  emit('completed', { sequence: 4 })
  await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
  expect(start.mock.calls[0]?.[0]).toMatchObject({
    prompt: 'Danach',
    after: { runId: 'a', sequence: 4 },
    options: { profile: 'approval', shell: true }
  })
})

it('wartet mit Einzelfreigaben, wenn man inzwischen auf „Nur lesen“ stellt', async () => {
  const { draft, add, emit, start } = await setup()
  draft.options = { model: 'test', profile: 'approval', effort: null }
  await add('Danach')
  draft.options = { model: 'test', profile: 'read-only', effort: null }
  emit('completed')
  await flushPromises()
  expect(start).not.toHaveBeenCalled()
})

it('ordnet Folgeaufträge um und pausiert danach bis „Nächste senden“', async () => {
  const { wrapper, draft, add, start, emit } = await setup()
  draft.options = { model: 'test', profile: 'approval', shell: true, effort: null }
  await add('Zwei')
  await add('Eins')
  expect(draft.queue.waiting).toBe('a')
  await wrapper.findAll('.queue .up')[1]!.trigger('click')
  expect(draft.queue.waiting).toBeNull()
  expect(draft.queue.items.map((item) => item.text)).toEqual(['Eins', 'Zwei'])
  await wrapper.findAll('.queue .down')[0]!.trigger('click')
  expect(draft.queue.items.map((item) => item.text)).toEqual(['Zwei', 'Eins'])
  emit('completed')
  await flushPromises()
  expect(start).not.toHaveBeenCalled()
  await wrapper.get('.queue .next').trigger('click')
  await flushPromises()
  expect(start).toHaveBeenCalledWith(
    expect.objectContaining({ prompt: 'Zwei', options: expect.objectContaining({ profile: 'approval', shell: true }) })
  )
  expect(draft.queue.waiting).toBe('b')
})
it('stellt die Warteschlange pausiert wieder her und verlangt fehlende Dateien erneut', async () => {
  const options = { model: 'test', profile: 'approval', shell: true, effort: null }
  const { draft, wrapper, start, emit } = await setup({
    revision: 'prior',
    text: 'Entwurf',
    quote: '',
    options,
    references: [],
    items: [
      {
        id: 'one',
        text: 'Datei',
        quote: '',
        options,
        references: [{ kind: 'attachment', name: 'test.txt' }]
      }
    ]
  })
  expect(draft.text).toBe('Entwurf')
  expect(draft.options?.profile).toBe('read-only')
  expect(draft.queue.waiting).toBeNull()
  emit('completed')
  await flushPromises()
  expect(start).not.toHaveBeenCalled()
  expect(wrapper.get('.next').attributes('disabled')).toBeDefined()
  await wrapper.get('form textarea').setValue('')
  await wrapper.get('.recover').trigger('click')
  expect(draft.text).toBe('Datei')
  expect(wrapper.get('.send').attributes('disabled')).toBeDefined()
  await wrapper.get('.remove-reference').trigger('click')
  expect(wrapper.get('.send').attributes('disabled')).toBeUndefined()
})
it('braucht für eine wiederhergestellte Shell-Nachricht die erneute Wahl der Shell-Rechte', async () => {
  const options = { model: 'test', profile: 'approval', shell: true, effort: null }
  const { draft, wrapper, start, emit } = await setup({
    revision: 'prior',
    text: '',
    quote: '',
    options,
    references: [],
    items: [{ id: 'one', text: 'Prüfen', quote: '', options, references: [] }]
  })
  expect(draft.options?.profile).toBe('read-only')
  emit('completed')
  await flushPromises()
  expect(start).not.toHaveBeenCalled()
  expect(wrapper.get('.next').attributes('disabled')).toBeDefined()
  draft.options = { profile: 'approval', model: 'test', effort: null }
  await flushPromises()
  expect(wrapper.get('.next').attributes('disabled')).toBeDefined()
  await wrapper.get('.recover').trigger('click')
  expect(draft.options?.profile).toBe('read-only')
  expect(draft.options?.shell).toBeUndefined()
  expect(draft.text).toBe('Prüfen')
  expect(start).not.toHaveBeenCalled()
})
it('speichert den letzten Stand ohne Binärdaten oder laufende Freigaben', async () => {
  const { saveDraft, add, draft, wrapper } = await setup()
  draft.attachments = [new File(['Geheim'], 'test.txt')]
  draft.references = [{ kind: 'attachment', name: 'test.txt' }]
  await add('Erster')
  await wrapper.get('form textarea').setValue('Notiz')
  wrapper.unmount()
  mounted = undefined
  await flushPromises()
  const saved = saveDraft.mock.calls.at(-1)?.[0]
  expect(saved).toMatchObject({
    sessionId,
    previous: null,
    draft: { text: 'Notiz', items: [{ text: 'Erster', references: [{ kind: 'attachment', name: 'test.txt' }] }] }
  })
  expect(saved.draft.items[0]).not.toHaveProperty('attachments')
  expect(saved.draft).not.toHaveProperty('waiting')
})
function storedDraft() {
  const item = {
    quote: '',
    references: [],
    id: 'todo',
    text: 'Merken',
    options: { model: 'test', profile: 'read-only', effort: null }
  }
  return { revision: 'saved', text: 'Aufbewahren', quote: '', references: [], items: [{ ...item, id: 'start' }, item] }
}
it('schreibt bei der Wiederherstellung nichts und unterdrückt bereits gestartete Aufträge', async () => {
  const { wrapper, draft, saveDraft } = await setup(storedDraft())
  expect(draft.queue.items.map((item) => item.id)).toEqual(['todo'])
  expect(draft.text).toBe('Aufbewahren')
  wrapper.unmount()
  mounted = undefined
  await flushPromises()
  expect(saveDraft).not.toHaveBeenCalled()
})
it('unterdrückt auch einen eingereihten Auftrag mit unbestätigtem Ausgang im Verlauf', async () => {
  const history = running('a', 1, 'start')
  history.history[0]!.events = []
  const { draft } = await setup(storedDraft(), '', history)
  expect(draft.queue.items.map((item) => item.id)).toEqual(['todo'])
})
it.each([true, false])(
  'entscheidet bei Eingabe vor dem Laden bewusst über den gespeicherten Entwurf (%s)',
  async (stored) => {
    const { wrapper, draft, saveDraft } = await setup(storedDraft(), 'Früh')
    expect(draft.text).toBe('Früh')
    expect(draft.queue.items.map((item) => item.id)).toEqual(['todo'])
    expect(saveDraft).not.toHaveBeenCalled()
    expect(wrapper.get('.enqueue').attributes('disabled')).toBeDefined()
    await wrapper.get(stored ? '.stored' : '.local').trigger('click')
    expect(draft.text).toBe(stored ? 'Aufbewahren' : 'Früh')
    wrapper.unmount()
    mounted = undefined
    await flushPromises()
    if (stored) expect(saveDraft).not.toHaveBeenCalled()
    else
      expect(saveDraft).toHaveBeenCalledWith(
        expect.objectContaining({ previous: 'saved', draft: expect.objectContaining({ text: 'Früh' }) })
      )
  }
)
it('verwendet die Nachrichten-ID auch für den Start', async () => {
  const { draft, add, emit, start } = await setup()
  await add('Zuerst')
  const id = draft.queue.items[0]?.id
  emit('completed')
  await flushPromises()
  expect(start.mock.calls[0]?.[0].commandId).toBe(id)
})
it('reiht erweiterte Rechte nicht ein und pausiert beim Schließen des Felds', async () => {
  const { draft, wrapper, add } = await setup()
  await add('Eins')
  draft.options = { model: 'test', profile: 'workspace', effort: null }
  await wrapper.get('form textarea').setValue('Zwei')
  expect(wrapper.find('.enqueue').exists()).toBe(false)
  wrapper.unmount()
  mounted = undefined
  expect(draft.queue.waiting).toBeNull()
  expect(draft.queue.items).toHaveLength(1)
  expect(draft.text).toBe('Zwei')
})

it('hält den Review aus der Warteschlange und bewahrt nachträglich ergänzte Bezüge beim Verwerfen', async () => {
  const { wrapper, draft, emit, start } = await setup()
  draft.text = 'Bitte prüfen'
  draft.review = {
    path: 'Plan.md',
    source: 'Text',
    version: 'v1',
    notes: [],
    expected: null,
    sequence: 0,
    state: 'ready'
  }
  await flushPromises()
  expect(wrapper.get('.review-draft').text()).toContain('Plan.md')
  expect(draft.references).toEqual([])
  expect(wrapper.find('.enqueue').exists()).toBe(false)
  await wrapper.get('form textarea').trigger('keydown', { key: 'Enter' })
  expect(draft.queue.items).toEqual([])
  emit('completed')
  await flushPromises()
  expect(start).not.toHaveBeenCalled()
  expect(draft.text).toBe('Bitte prüfen')
  draft.references.push({ kind: 'skill', id: 'check' })
  await wrapper.get('.discard-handoff').trigger('click')
  expect(draft.text).toBe('')
  expect(draft.review).toBeUndefined()
  expect(draft.references).toEqual([{ kind: 'skill', id: 'check' }])
})
