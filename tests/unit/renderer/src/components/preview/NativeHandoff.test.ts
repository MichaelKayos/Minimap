import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { savedDraft } from '@src/shared/sessions/native-draft'
import { conversation } from '@src/shared/contract/native'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { path, prompt, source, id, base, initial, sessionId, config, session, setup } from './native-handoff-world'

it('sichert den vor dem Öffnen vorbereiteten Auftrag auch ohne weitere Eingabe', async () => {
  const { prepare, chat, api } = await setup()
  await prepare()
  const { view } = await chat()
  view.unmount()
  await flushPromises()
  expect(api.native.saveDraft).toHaveBeenCalledWith(
    expect.objectContaining({
      draft: expect.objectContaining({ text: prompt, review: expect.objectContaining({ path }) })
    })
  )
  expect(api.native.start).not.toHaveBeenCalled()
})

async function reopenReview(unclear = false) {
  const first = await setup()
  await first.prepare()
  const { view, send } = await first.chat()
  await view.get('textarea').setValue('Eigene Ergänzung')
  if (unclear) {
    first.api.native.start.mockResolvedValue({ reason: 'unclear' })
    await send()
  }
  view.unmount()
  await flushPromises()
  const data = v.parse(savedDraft, first.api.native.saveDraft.mock.calls.at(-1)?.[0].draft)
  expect(data.review).not.toHaveProperty('source')
  const next = await setup()
  next.api.native.snapshot.mockResolvedValue({ value: { ...initial, draft: data } })
  next.api.preview.reviewSource.mockResolvedValue(source)
  return next
}

it('rettet den bearbeiteten Auftrag und verlangt nach Neustart eine neue Prüfung vor dem Senden', async () => {
  const { chat, api, draft } = await reopenReview()
  const { view, send } = await chat()
  expect(draft.text).toBe('Eigene Ergänzung')
  await send()
  expect(api.native.start).not.toHaveBeenCalled()
  await view.get('.check-handoff').trigger('click')
  await flushPromises()
  expect(draft.review?.state).toBe('ready')
  await send()
  expect(api.native.start).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ prompt: 'Eigene Ergänzung' }))
  view.unmount()
})

it.each(['Datei', 'Notiz', 'Konto', 'Lauf'])('sperrt den geretteten Text bei Änderung von %s', async (cause) => {
  const { chat, api, draft } = await reopenReview()
  if (cause === 'Datei') api.preview.reviewSource.mockResolvedValue(null)
  if (cause === 'Notiz') api.preview.reviewNotes.mockResolvedValue({ notes: [], invalid: 0 })
  if (cause === 'Konto')
    api.native.connection.mockResolvedValue({ state: 'sign-in-required', subscription: false, reason: 'wrong-account' })
  if (cause === 'Lauf') api.native.list.mockResolvedValue({ value: [{ ...initial.snapshot, sequence: 9 }] })
  const { view, send } = await chat()
  await view.get('.check-handoff').trigger('click')
  await flushPromises()
  await send()
  expect(api.native.start).not.toHaveBeenCalled()
  expect(draft.text).toBe('Eigene Ergänzung')
  expect(draft.review?.state).toBe('outdated')
  view.unmount()
})

it('bietet nach konkurrierender Sicherung die Wahl an und hält den Auftrag zurück', async () => {
  const { chat, prepare, api, draft } = await setup()
  await prepare()
  const { view, send } = await chat()
  api.native.saveDraft.mockResolvedValueOnce({ reason: 'busy' })
  api.native.snapshot.mockResolvedValue({
    value: { ...initial, draft: { revision: 'neu', text: 'Fremd', quote: '', items: [], references: [] } }
  })
  await send()
  expect(draft.text).toBe(prompt)
  expect(api.native.start).not.toHaveBeenCalled()
  await view.get('.stored').trigger('click')
  expect(draft.text).toBe('Fremd')
  expect(draft.review).toBeUndefined()
  view.unmount()
})

it('wiederholt einen ungewissen Versand auch nach Neustart nicht', async () => {
  const { chat, api, draft } = await reopenReview(true)
  const { view, send } = await chat()
  expect(draft.review?.state).toBe('unclear')
  expect(view.get('textarea').attributes('readonly')).toBeDefined()
  expect(view.find('.check-handoff').exists()).toBe(false)
  await send()
  expect(api.native.start).not.toHaveBeenCalled()
  view.unmount()
})

it('erkennt eine bereits angenommene Nachricht nach unterbrochener Bestätigung', async () => {
  const first = await setup()
  await first.prepare()
  const { view, send } = await first.chat()
  await send()
  const saved = first.api.native.saveDraft.mock.calls.find(([input]) => input.draft.review?.commandId)
  const response = await first.api.native.start.mock.results[0]?.value
  if (!saved || !response || 'reason' in response) throw Error('Auftrag fehlt')
  view.unmount()
  const next = await setup()
  next.api.native.snapshot.mockResolvedValue({ value: { ...response.value, draft: saved[0].draft } })
  const reopened = await next.chat()
  expect(next.draft.review?.state).toBe('sent')
  expect(next.draft.text).toBe(prompt)
  await reopened.send()
  expect(next.api.native.start).not.toHaveBeenCalled()
  reopened.view.unmount()
})

it('blockiert den Versand bei fehlender Sicherung und lässt den Text bearbeitbar', async () => {
  const { api, prepare, chat, draft } = await setup()
  await prepare()
  api.native.saveDraft.mockResolvedValue({ reason: 'storage' })
  const { view, send } = await chat()
  await send()
  expect(api.native.start).not.toHaveBeenCalled()
  expect(draft.text).toBe(prompt)
  expect(draft.review?.state).toBe('ready')
  view.unmount()
})

it('legt einen neuen Review auch nach einem geleerten Chatentwurf an', async () => {
  const { api, prepare, chat } = await setup()
  await prepare()
  api.native.snapshot.mockResolvedValue({
    value: { ...initial, draft: { revision: 'alt', text: '', quote: '', items: [], references: [] } }
  })
  const { view, send } = await chat()
  await send()
  expect(api.native.start).toHaveBeenCalledOnce()
  view.unmount()
})

it.each(['native:new', 'native:' + sessionId])(
  'bereitet %s nur als Entwurf vor und merkt erst die bestätigte Sendung',
  async (target) => {
    const { api, draft, show, history, prepare, chat } = await setup()
    await prepare(target)
    expect(show).toHaveBeenCalledExactlyOnceWith(session)
    expect(api.native.open).toHaveBeenCalledTimes(target === 'native:new' ? 1 : 0)
    expect(api.native.start).not.toHaveBeenCalled()
    expect(api.newSession.start).not.toHaveBeenCalled()
    expect(draft.text).toBe(prompt)
    expect(history).toHaveBeenCalledTimes(1)
    const { view, send } = await chat()
    await view.get('textarea').setValue('Bearbeitet')
    await send()
    expect(api.native.start).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        prompt: 'Bearbeitet',
        expectedSequence: 4,
        options: expect.objectContaining({ profile: 'read-only' })
      })
    )
    expect(history).toHaveBeenLastCalledWith({
      action: 'checkpoint',
      kind: 'handoff',
      path,
      text: source,
      notes: [{ id, version: 'v2' }],
      expected: null
    })
    expect(history).toHaveBeenCalledTimes(2)
    expect(draft.text).toBe('')
    view.unmount()
  }
)

it.each(['text', 'quote', 'attachments', 'references', 'collision', 'queue', 'planning'])(
  'schützt vorhandenen Entwurf mit %s',
  async (part) => {
    const { draft, prepare, show } = await setup()
    if (part === 'planning') draft.planning = true
    if (part === 'text') draft.text = 'Mein Auftrag'
    if (part === 'quote') draft.quote = 'Zitat'
    if (part === 'attachments') draft.attachments.push(new File(['A'], 'A.txt'))
    if (part === 'references') draft.references.push({ kind: 'quote', text: 'Dokument' })
    if (part === 'collision') draft.collisions.push(new File(['A'], 'A.txt'))
    if (part === 'queue')
      draft.queue.items.push({
        id: 'later',
        text: 'Später',
        quote: '',
        attachments: [],
        references: [],
        options: { model: 'm', profile: 'read-only', effort: null }
      })
    const previous = JSON.stringify(draft)
    await prepare()
    expect(show).not.toHaveBeenCalled()
    expect(JSON.stringify(draft)).toBe(previous)
  }
)

it('schützt den gespeicherten Entwurf eines noch nicht geöffneten Chats', async () => {
  const { draft, api, prepare, show } = await setup()
  api.native.overview.mockResolvedValue({ revision: 2, sessions: [{ ...session, hasNativeDraft: true }] })
  await prepare()
  expect(show).not.toHaveBeenCalled()
  expect(draft.text).toBe('')
  expect(api.native.start).not.toHaveBeenCalled()
})

it('beachtet eine inzwischen fehlende Session und schreibt keinen Entwurf', async () => {
  const { draft, api, prepare, show } = await setup()
  api.native.list.mockResolvedValue({ value: [] })
  await prepare()
  expect(show).not.toHaveBeenCalled()
  expect(draft.text).toBe('')
})

it.each(['note', 'document', 'run', 'provider', 'error', 'unclear'])(
  'verhindert einen falschen Prüfstand bei %s',
  async (cause) => {
    const { api, prepare, chat, draft, history } = await setup()
    await prepare()
    if (cause === 'document') api.preview.reviewCurrent.mockResolvedValue(false)
    if (cause === 'note') api.preview.reviewNotes.mockResolvedValue({ notes: [], invalid: 0 })
    if (cause === 'run')
      api.native.snapshot.mockResolvedValue({
        value: v.parse(conversation, { snapshot: { ...base, sequence: 7 }, history: [] })
      })
    if (cause === 'provider')
      api.native.snapshot.mockResolvedValue({
        value: v.parse(conversation, { snapshot: { ...base, providerId: 'claude' }, history: [] })
      })
    if (cause === 'error') api.native.start.mockResolvedValue({ reason: 'busy' })
    if (cause === 'unclear') api.native.start.mockResolvedValue({ reason: 'unclear' })
    const { view, send } = await chat()
    await send()
    if (cause === 'unclear') await send()
    expect(api.native.start).toHaveBeenCalledTimes(['error', 'unclear'].includes(cause) ? 1 : 0)
    expect(history).toHaveBeenCalledTimes(1)
    expect(draft.text).toBe(prompt)
    view.unmount()
  }
)

it('lässt beim Verwerfen eines Entwurfs die Session und den Prüfstand unangetastet', async () => {
  const { api, prepare, chat, draft, history } = await setup()
  await prepare()
  const { view } = await chat()
  await view.get('.discard-handoff').trigger('click')
  expect(draft.text).toBe('')
  expect(api.native.start).not.toHaveBeenCalled()
  expect(history).toHaveBeenCalledTimes(1)
  view.unmount()
})

it('ersetzt mit einer Absatzfrage keinen Prüfstand', async () => {
  const { api, prepare, chat, history } = await setup(true)
  await prepare()
  const { view, send } = await chat()
  await send()
  expect(api.native.start).toHaveBeenCalledOnce()
  expect(history).not.toHaveBeenCalled()
  view.unmount()
})

it('schreibt bei Konto- oder Ordnerwechsel keinen Entwurf', async () => {
  const { draft, api, prepare, show } = await setup()
  api.native.connection.mockResolvedValueOnce({
    state: 'sign-in-required',
    subscription: false,
    reason: 'wrong-account'
  })
  await prepare()
  expect(show).not.toHaveBeenCalled()
  api.native.overview.mockResolvedValue({ revision: 2, sessions: [{ ...session, worktree: '/anderes-projekt' }] })
  await prepare()
  expect(show).not.toHaveBeenCalled()
  expect(draft.text).toBe('')
})

it('lässt beim Abbruch vor der Verbindungsprüfung den Anbieter unberührt', async () => {
  const { wrapper, api, prepare } = await setup()
  api.native.connection.mockImplementationOnce(async () => {
    wrapper.unmount()
    return { state: 'ready', subscription: true, accountId: initial.snapshot.accountId } as const
  })
  await prepare('native:new')
  expect(api.native.open).not.toHaveBeenCalled()
  expect(api.native.start).not.toHaveBeenCalled()
})

it('wertet eine Antwort ohne bestätigten Lauf als unklar und sendet nicht erneut', async () => {
  const { api, prepare, chat, history, draft } = await setup()
  await prepare()
  api.native.start.mockResolvedValue({ value: initial })
  const { view, send } = await chat()
  await send()
  await send()
  expect(api.native.start).toHaveBeenCalledTimes(1)
  expect(history).toHaveBeenCalledTimes(1)
  expect(draft.text).toBe(prompt)
  view.unmount()
})

it('behält eine neue Eingabe während der Prüfung bei und versendet keine alte Fassung', async () => {
  const { api, prepare, chat, draft } = await setup()
  await prepare()
  api.preview.reviewCurrent.mockImplementationOnce(async () => {
    draft.text = 'Neu'
    return true
  })
  const { view, send } = await chat()
  await send()
  expect(api.native.start).not.toHaveBeenCalled()
  expect(draft.text).toBe('Neu')
  view.unmount()
})

it('behält Nur-Lesen trotz früherer Freigaben bei veraltetem Dokument bei', async () => {
  const { api, prepare, chat, draft } = await setup()
  const lastRun = { runId: 'old', config: { ...config, profile: 'approval' }, result: { kind: 'completed' } }
  api.native.snapshot.mockResolvedValue({
    value: v.parse(conversation, { snapshot: { ...base, lastRun }, history: [] })
  })
  await prepare()
  const { view, send } = await chat()
  expect(draft.options?.profile).toBe('read-only')
  api.preview.reviewCurrent.mockResolvedValue(false)
  await send()
  expect(api.native.start).not.toHaveBeenCalled()
  expect(draft.options?.profile).toBe('read-only')
  view.unmount()
})

it.each(['quote', 'reference', 'file', 'collision', 'model', 'effort', 'profile'])(
  'hält den Auftrag bei Änderung von %s während der Prüfung zurück',
  async (part) => {
    const { api, prepare, chat, draft, history } = await setup()
    await prepare()
    const { view, send } = await chat()
    draft.quote = 'Zitat'
    draft.references.push({ kind: 'attachment', name: 'Plan.md' })
    draft.attachments.push(new File(['A'], 'Plan.md'))
    draft.options!.profile = 'approval'
    api.preview.reviewCurrent.mockImplementationOnce(async () => {
      if (part === 'quote') draft.quote = ''
      if (part === 'reference') draft.references.pop()
      if (part === 'collision') draft.collisions.push(new File(['B'], 'Plan.md'))
      if (part === 'file') draft.attachments[0] = new File(['B'], 'Plan.md')
      if (part === 'model') draft.options!.model = 'anders'
      if (part === 'effort') draft.options!.effort = 'high'
      if (part === 'profile') draft.options!.profile = 'read-only'
      return true
    })
    await send()
    expect(api.native.start).not.toHaveBeenCalled()
    expect(draft.review?.state).toBe('ready')
    expect(draft.options?.profile).toBe(part === 'profile' ? 'read-only' : 'approval')
    expect(history).toHaveBeenCalledTimes(1)
    view.unmount()
  }
)

it('verwendet beim Einlesen der Anhänge keine vorübergehend gewählten Freigaben', async () => {
  const { api, prepare, chat, draft } = await setup()
  await prepare()
  const { view, send } = await chat()
  const file = new File(['A'], 'Plan.md')
  draft.references.push({ kind: 'attachment', name: file.name })
  draft.attachments.push(file)
  vi.spyOn(file, 'arrayBuffer').mockImplementationOnce(async () => {
    draft.options!.profile = 'approval'
    return new Uint8Array([65]).buffer
  })
  api.preview.reviewCurrent.mockImplementationOnce(async () => {
    draft.options!.profile = 'read-only'
    return true
  })
  await send()
  expect(api.native.start).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      options: expect.objectContaining({ profile: 'read-only' }),
      attachments: [{ name: file.name, text: 'A' }]
    })
  )
  view.unmount()
})

it('bietet unter den nativen Chats nur Codex für die Übergabe an', async () => {
  const { wrapper, pinia } = await setup()
  const target = 'option[value="native:' + sessionId + '"]'
  expect(wrapper.find(target).exists()).toBe(true)
  useSessionsStore(pinia).sessions = [{ ...session, providerId: 'claude' }]
  await flushPromises()
  expect(wrapper.find(target).exists()).toBe(false)
})

it('sendet den Review ohne entfernte Bezüge und ohne automatischen Folgeauftrag', async () => {
  const { draft, api, prepare, chat } = await setup()
  await prepare()
  const { view, send } = await chat()
  draft.references.push({ kind: 'quote', text: 'Zusätzlicher Bezug' })
  await flushPromises()
  await view.get('.remove-reference').trigger('click')
  await send()
  expect(api.native.start).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ expectedSequence: 4, references: [] })
  )
  expect(api.native.start.mock.calls[0]?.[0]).not.toHaveProperty('after')
  expect(draft.references).toEqual([])
  view.unmount()
})
