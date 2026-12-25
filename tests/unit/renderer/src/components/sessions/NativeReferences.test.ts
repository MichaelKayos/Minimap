import { it, expect, vi, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { conversation } from '@src/shared/contract/native'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { sid } from '@tests/fakes/session-id'

const sessionId = sid('75cc9116-cc41-48df-a12e-8daf5cd164a1')
const initial = parse(conversation, {
  snapshot: {
    phase: 'free',
    sessionId,
    providerId: 'fake',
    accountId: 'user',
    threadId: 'thread',
    sequence: 0,
    lastRun: null
  },
  history: []
})
const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
})
async function setup() {
  const result = mountWithApp(NativeChat, {
    props: { sessionId, title: 'Test', cwd: '/root' },
    api: {
      native: {
        snapshot: vi.fn().mockResolvedValue({ value: initial }),
        capabilities: vi.fn().mockResolvedValue({
          value: {
            version: '1',
            profiles: ['read-only'],
            models: [{ id: 'm', efforts: [], defaultEffort: null }],
            features: { references: 'confirmed', attachments: 'confirmed', skills: 'confirmed' }
          }
        }),
        files: vi.fn().mockResolvedValue({ value: ['src/main.ts', 'src/index.ts', 'README.md'] }),
        skills: vi.fn().mockResolvedValue({ value: ['test', 'test-data'] }),
        start: vi.fn().mockResolvedValue({ reason: 'missing' })
      }
    }
  })
  useEnvironmentStore().environment = { name: 'Root', path: '/root' }
  mounted.push(result.wrapper)
  await flushPromises()
  const field = result.wrapper.get('textarea')
  async function type(text: string) {
    await field.setValue(text)
    field.element.setSelectionRange(text.length, text.length)
    await field.trigger('input')
    await flushPromises()
  }
  return { ...result, field, type }
}
it('behält beim erneuten Öffnen des Katalogs den ausgewählten Skill-Stand bis zur neuen Auswahl', async () => {
  const { api, field, type, wrapper } = await setup()
  api.native.skills.mockResolvedValueOnce({ value: ['review'], versions: [{ id: 'review', version: 'first' }] })
  await type('/rev')
  await field.trigger('keydown', { key: 'Enter' })
  const draft = useNativeChatStore().draftFor(sessionId)
  expect(draft.references).toEqual([{ kind: 'skill', id: 'review', version: 'first' }])
  api.native.skills.mockResolvedValueOnce({ value: ['review'], versions: [{ id: 'review', version: 'second' }] })
  await wrapper.get('.add').trigger('click')
  await wrapper.get('.tabs button:nth-child(2)').trigger('click')
  await flushPromises()
  expect(draft.references).toEqual([{ kind: 'skill', id: 'review', version: 'first' }])
  await wrapper.get('[role=option]').trigger('click')
  expect(draft.references).toEqual([{ kind: 'skill', id: 'review', version: 'second' }])
})
it('ersetzt nur den aktiven Suchtext, filtert und schließt bei Escape ohne Senden', async () => {
  const { wrapper, api, field, type } = await setup()
  await type('Teste @src/')
  expect(wrapper.findAll('[role=option]')).toHaveLength(2)
  await field.trigger('keydown', { key: 'ArrowDown' })
  await field.trigger('keydown', { key: 'Enter' })
  expect(field.element.value).toBe('Teste ')
  expect(wrapper.text()).toContain('src/index.ts')
  await type('Teste @not-found')
  await field.trigger('keydown', { key: 'Enter' })
  expect(api.native.start).not.toHaveBeenCalled()
  await field.trigger('keydown', { key: 'Escape' })
  expect(field.element.value).toBe('Teste @not-found')
  await type('/test-d')
  await wrapper.get('[role=option]').trigger('click')
  expect(field.element.value).toBe('/test-data ')
  expect(api.native.start).not.toHaveBeenCalled()
  await type('/test-data Teste')
  await field.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(api.native.start).toHaveBeenCalledWith(
    expect.objectContaining({
      references: [
        { kind: 'file', entry: 'src/index.ts' },
        { kind: 'skill', id: 'test-data' }
      ]
    })
  )
  expect(field.element.value).toBe('/test-data Teste')
  expect(wrapper.findAll('.remove-reference')).toHaveLength(1)
  expect(useNativeChatStore().draftFor(sid('other')).references).toEqual([])
})
it('nimmt interne Dateien nur einmal und liest externe Texte erst beim Senden', async () => {
  const { wrapper, api, field, type } = await setup()
  const data = new DataTransfer()
  useDragStore().marks.startFileDrag(data, '@src/main.ts', 'src/main.ts')
  await wrapper.get('.history').trigger('drop', { dataTransfer: data })
  expect(wrapper.find('.remove-reference').exists()).toBe(false)
  for (let i = 0; i < 2; i++) await field.trigger('drop', { dataTransfer: data })
  expect(wrapper.findAll('.remove-reference')).toHaveLength(1)
  await wrapper.get('.remove-reference').trigger('click')
  const file = new File(['Text'], 'log.txt', { type: 'text/plain' })
  const read = vi.spyOn(file, 'arrayBuffer')
  await field.trigger('drop', { dataTransfer: { files: [file], types: ['Files'], getData: () => '' } })
  expect(read).not.toHaveBeenCalled()
  await type('Ansehen')
  await field.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(api.native.start).toHaveBeenCalledWith(
    expect.objectContaining({ attachments: [{ name: 'log.txt', text: 'Text' }] })
  )
})

it('zeigt den Inhalt eines Anhangs nur auf Wunsch und ohne Versand', async () => {
  const { wrapper, field, api } = await setup()
  const files = [new File(['Umsatz,42'], 'Bericht.csv')]
  await field.trigger('drop', { dataTransfer: { files, types: ['Files'], getData: () => '' } })
  await wrapper.get('.attachment').trigger('click')
  await flushPromises()
  expect(wrapper.get('dialog pre').text()).toBe('Umsatz,42')
  expect(api.native.start).not.toHaveBeenCalled()
  await wrapper.get('dialog button').trigger('click')
  expect(wrapper.find('dialog').exists()).toBe(false)
})

it.each([true, false])('klärt gleiche Namen vor dem Senden, ersetzen %s', async (replace) => {
  const { wrapper, field, type, api } = await setup()
  await type('Vergleichen')
  const files = ['alt', 'neu'].map((text) => new File([text], 'Q1.csv'))
  await field.trigger('drop', { dataTransfer: { files, types: ['Files'], getData: () => '' } })
  await field.trigger('keydown', { key: 'Enter' })
  expect(api.native.start).not.toHaveBeenCalled()
  await wrapper.get(replace ? '.collision button:last-child' : '.collision button:first-of-type').trigger('click')
  await field.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(api.native.start).toHaveBeenCalledWith(
    expect.objectContaining({ attachments: [{ name: 'Q1.csv', text: replace ? 'neu' : 'alt' }] })
  )
})
it('verweigert den gleichnamigen Dateipfad im anderen Worktree', async () => {
  const { wrapper, field } = await setup()
  await wrapper.setProps({ cwd: '/other' })
  const data = new DataTransfer()
  useDragStore().marks.startFileDrag(data, '@src/main.ts', 'src/main.ts')
  await field.trigger('drop', { dataTransfer: data })
  expect(wrapper.find('.remove-reference').exists()).toBe(false)
  expect(wrapper.get('[role=alert]').text()).toContain('anderen Arbeitsordner')
})

it('lädt den Skill-Katalog nach einem Fehler beim nächsten Öffnen erneut', async () => {
  const { wrapper, api } = await setup()
  api.native.skills.mockResolvedValueOnce({ reason: 'connection-lost' })
  if (!wrapper.find('.picker').exists()) await wrapper.get('.add').trigger('click')
  await wrapper.get('.tabs button:nth-child(2)').trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('nicht verfügbar')
  if (!wrapper.find('.picker').exists()) await wrapper.get('.add').trigger('click')
  await wrapper.get('.tabs button:nth-child(2)').trigger('click')
  await flushPromises()
  expect(wrapper.findAll('[role=option]')).toHaveLength(2)
})

it('entfernt Bezüge nach dem Senden und behält sie bei fehlenden Dateien', async () => {
  const { wrapper, field, api, type } = await setup()
  const chat = useNativeChatStore()
  const draft = chat.draftFor(sessionId)
  await type('Prüfe @README')
  await field.trigger('keydown', { key: 'Enter' })
  expect(api.native.start).not.toHaveBeenCalled()
  api.native.start.mockResolvedValueOnce({ value: initial })
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(draft.references).toEqual([])
  await type('Ohne Bezug')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(api.native.start).toHaveBeenLastCalledWith(expect.objectContaining({ references: [] }))
  await type('Erneut @README')
  await field.trigger('keydown', { key: 'Enter' })
  expect(draft.references).toEqual([{ kind: 'file', entry: 'README.md' }])
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(wrapper.text()).toContain('ausgewählte Datei fehlt')
  expect(draft.text).toBe('Erneut ')
  expect(draft.references).toHaveLength(1)
  api.native.start.mockResolvedValueOnce({ value: initial })
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(api.native.start).toHaveBeenLastCalledWith(
    expect.objectContaining({ prompt: 'Erneut ', references: [{ kind: 'file', entry: 'README.md' }] })
  )
  expect(draft.references).toEqual([])
})

it('behält beim Entfernen zwischen zwei Anhängen Namen, Vorschau und Inhalt zusammen', async () => {
  const { wrapper, api, field, type } = await setup()
  const drop = (name: string, contents: string) =>
    field.trigger('drop', {
      dataTransfer: { files: [new File([contents], name)], types: ['Files'], getData: () => '' }
    })
  await drop('a.txt', 'eins')
  await type('/test-d')
  await field.trigger('keydown', { key: 'Enter' })
  await drop('b.txt', 'zwei')
  expect(wrapper.findAll('.remove-reference')).toHaveLength(2)
  await wrapper.get('.remove-reference').trigger('click')
  expect(wrapper.get('.attachment').text()).toBe('b.txt')
  api.native.skills.mockResolvedValueOnce({ value: ['new-skill'] })
  if (!wrapper.find('.picker').exists()) await wrapper.get('.add').trigger('click')
  await wrapper.get('.tabs button:nth-child(2)').trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=option]').text()).toContain('new-skill')
  await field.trigger('keydown', { key: 'Escape' })
  await type('Prüfe')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(api.native.start).toHaveBeenCalledWith(
    expect.objectContaining({
      attachments: [{ name: 'b.txt', text: 'zwei' }],
      references: [{ kind: 'attachment', name: 'b.txt' }]
    })
  )
})

it('zeigt den gesendeten Kontext und bindet erneut ausgewählte Prüfzeilen an ihre Fassung', async () => {
  const { wrapper, api, type } = await setup()
  const line = { kind: 'review-line', entry: 'a.ts', sequence: 1, line: 2, side: 'source', version: 'v1', text: 'x' }
  const history = parse(conversation, {
    ...initial,
    history: [
      {
        commandId: 'old',
        prompt: 'Vergleiche',
        events: [],
        references: [line, { kind: 'attachment', name: 'a.txt' }, { kind: 'quote', text: 'vorher' }]
      }
    ]
  })
  api.native.start.mockResolvedValueOnce({ value: history })
  await type('Vergleiche')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  const message = wrapper.get('article.user')
  expect(message.text()).toContain('Mitgesendete Bezüge')
  expect(message.text()).toContain('a.ts:2')
  const draft = useNativeChatStore().draftFor(sessionId)
  expect(draft.references).toEqual([])
  draft.references.push(history.history[0]!.references![0]!)
  await type('Noch einmal')
  api.native.start.mockResolvedValueOnce({ reason: 'invalid-input' })
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(wrapper.text()).toContain('Zeilenbezug ist veraltet')
  expect(draft.references).toEqual([line])
  expect(draft.text).toBe('Noch einmal')
})

it('fügt bekannte Dateien und nur den Pfad eines anderen Dateityps an der Schreibmarke ein', async () => {
  const { api, field, wrapper, type } = await setup()
  await type('Bitte prüfen')
  field.element.setSelectionRange(6, 6)
  vi.mocked(api.pathOfFile).mockReturnValue('/demo/Plan.pdf')
  const files = [new File(['Text'], 'Note.txt'), new File(['privat'], 'Plan.pdf')]
  await field.trigger('paste', { clipboardData: { files } })
  expect(field.element.value).toBe('Bitte /demo/Plan.pdf prüfen')
  expect(wrapper.get('.attachment').text()).toBe('Note.txt')
  expect(useNativeChatStore().draftFor(sessionId).attachments).toHaveLength(1)
})
it('liest Zwischenablageeinträge ohne FileList und meldet fehlende lokale Pfade', async () => {
  const { wrapper, field } = await setup()
  const paste = (file: File) =>
    field.trigger('paste', { clipboardData: { files: [], items: [{ kind: 'file', getAsFile: () => file }] } })
  await paste(new File(['Text'], 'Note.txt'))
  expect(wrapper.get('.attachment').text()).toBe('Note.txt')
  await paste(new File(['privat'], 'Plan.pdf'))
  expect(wrapper.get('[role=alert]').text()).toContain('Dateipfad')
  expect(field.element.value).toBe('')
})

it('zeigt einen Skill mit unlesbarem Kopf mit Grund, aber nicht zur Auswahl', async () => {
  const { wrapper, api, type } = await setup()
  vi.mocked(api.native.skills).mockResolvedValue({ value: ['test'], unreadable: ['test-kaputt'] })
  await type('/test')
  const options = wrapper.findAll('[role=option]')
  expect(options.map((item) => item.text())).toEqual(['/test↵', '/test-kaputtKopf unlesbar'])
  expect(options[1]?.attributes('aria-disabled')).toBe('true')
  await options[1]?.trigger('click')
  expect(wrapper.get('textarea').element.value).toBe('/test')
  await type('/kaputt')
  expect(wrapper.findAll('[role=option]').map((item) => item.text())).toEqual(['/test-kaputtKopf unlesbar'])
})
