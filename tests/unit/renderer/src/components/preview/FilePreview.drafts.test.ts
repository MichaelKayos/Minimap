import { useEditingStore } from '@src/renderer/src/stores/editing'
import { flushPromises } from '@vue/test-utils'
import { it, expect, vi } from 'vitest'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { open, sourceEditor, text } from './file-preview.testutil'

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)
const path = 'Plan.md'
const draft = { text: 'Mein Entwurf', baseHash: 'h1', revision: 'alt' }

it('sichert den Entwurf bei ausgeschalteter Automatik und entfernt ihn erst nach dem Speichern', async () => {
  const { wrapper, api } = await open(text('Datei'), { path })
  api.preview.writeMarkdownDraft.mockResolvedValue({ revision: 'neu' })
  await wrapper.get('[data-mode=source]').trigger('click')
  await vi.dynamicImportSettled()
  const editor = await sourceEditor(wrapper)
  editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: draft.text } })
  await flushPromises()
  expect(api.preview.writeMarkdownDraft).toHaveBeenCalledWith({
    path,
    draft: { text: draft.text, baseHash: 'h1', baseText: 'Datei' },
    expected: null
  })
  expect(api.preview.save).not.toHaveBeenCalled()
  api.preview.save.mockResolvedValue({ ok: true, hash: 'h2' })
  api.emit('app.commandRequested', 'save')
  await flushPromises()
  expect(api.preview.save).toHaveBeenCalledWith({ path, text: draft.text, expectedHash: 'h1', overwrite: false })
  expect(api.preview.writeMarkdownDraft).toHaveBeenLastCalledWith({ path, draft: null, expected: 'neu' })
})

it('bietet nach dem Neustart den Entwurf an und schützt inzwischen geänderten Text', async () => {
  const { wrapper, api } = await open(text('Fremde Fassung', 'h2'), {
    path,
    api: { preview: { readMarkdownDraft: async () => ({ draft }) } }
  })
  expect(wrapper.get('.recover-draft').text()).toContain('Entwurf')
  vi.useFakeTimers()
  useSettingsStore().set('autoSave', true)
  await wrapper.get('.recover-draft').trigger('click')
  await flushPromises()
  expect(wrapper.find('.dirty').exists()).toBe(true)
  expect(wrapper.text()).toContain('außerhalb')
  await vi.advanceTimersByTimeAsync(2000)
  expect(api.preview.save).not.toHaveBeenCalled()
  expect(api.preview.writeMarkdownDraft).not.toHaveBeenCalled()
})

it('wiederholt eine gescheiterte Sicherung und ändert die Datei dabei nicht', async () => {
  const { wrapper, api } = await open(text('Datei'), { path })
  api.preview.writeMarkdownDraft
    .mockResolvedValueOnce({ reason: 'unavailable' })
    .mockResolvedValueOnce({ revision: 'gesichert' })
  await wrapper.get('[data-mode=source]').trigger('click')
  await vi.dynamicImportSettled()
  const editor = await sourceEditor(wrapper)
  editor.dispatch({ changes: { from: 0, insert: 'Neu ' } })
  await flushPromises()
  expect(wrapper.find('.draft-failure').exists()).toBe(true)
  await wrapper.get('.draft-failure button').trigger('click')
  await flushPromises()
  expect(wrapper.find('.draft-failure').exists()).toBe(false)
  expect(api.preview.writeMarkdownDraft).toHaveBeenLastCalledWith({
    path,
    draft: { text: 'Neu Datei', baseHash: 'h1', baseText: 'Datei' },
    expected: null
  })
  expect(api.preview.save).not.toHaveBeenCalled()
})

it.each([
  {
    grund: 'Größenlimit',
    preview: { kind: 'text', text: 'gekürzt', truncated: true, hash: 'neu', markdownMode: 'large' }
  },
  { grund: 'Schreibschutz', preview: { kind: 'text', text: 'Datei', truncated: false, hash: 'h1', readOnly: true } }
] as const)('sperrt bei $grund die Wiederherstellung und lässt die Sicherung stehen', async ({ preview }) => {
  const { wrapper, api } = await open(preview, {
    path,
    api: { preview: { readMarkdownDraft: async () => ({ draft }) } }
  })
  expect(wrapper.get('.recover-draft').attributes('disabled')).toBeDefined()
  wrapper.unmount()
  expect(api.preview.writeMarkdownDraft).not.toHaveBeenCalled()
})

it('lässt bei fehlgeschlagener Löschung den Entwurf zur Wiederherstellung stehen', async () => {
  const { wrapper, api } = await open(text('Datei'), {
    path,
    api: { preview: { readMarkdownDraft: async () => ({ draft }) } }
  })
  expect(api.preview.writeMarkdownDraft).not.toHaveBeenCalled()
  api.preview.writeMarkdownDraft.mockResolvedValue({ reason: 'unavailable' })
  await wrapper.get('.discard-draft').trigger('click')
  await flushPromises()
  expect(wrapper.find('.recover-draft').exists()).toBe(true)
  expect(wrapper.get('.draft-failure').text()).toBeTruthy()
  expect(api.preview.writeMarkdownDraft).toHaveBeenCalledWith({ path, draft: null, expected: 'alt' })
})

it('behält beim später abgebrochenen Beenden die Sicherung und sichert weitere Eingaben', async () => {
  const { wrapper, api } = await open(text('Datei'), { path })
  const editing = useEditingStore()
  editing.follow()
  api.preview.writeMarkdownDraft.mockResolvedValue({ revision: 'eins' })
  await wrapper.get('[data-mode=source]').trigger('click')
  await vi.dynamicImportSettled()
  const editor = await sourceEditor(wrapper)
  editor.dispatch({ changes: { from: 0, insert: 'A' } })
  await flushPromises()
  api.emit('app.leaveRequested', 1)
  await flushPromises()
  editing.asking!.resolve('discard')
  await flushPromises()
  expect(api.preview.writeMarkdownDraft).toHaveBeenCalledTimes(1)
  expect(api.app.answerLeave).toHaveBeenCalledWith({
    requestId: 1,
    allowed: true,
    drafts: [{ path, revision: 'eins' }]
  })
  // Eine spätere Rückfrage hält das Fenster offen.
  vi.useFakeTimers()
  editor.dispatch({ changes: { from: 0, insert: 'B' } })
  await vi.advanceTimersByTimeAsync(300)
  expect(api.preview.writeMarkdownDraft).toHaveBeenLastCalledWith({
    path,
    draft: { text: 'BADatei', baseHash: 'h1', baseText: 'Datei' },
    expected: 'eins'
  })
  expect(api.preview.save).not.toHaveBeenCalled()
})

it('entfernt beim Verwerfen für einen Feldwechsel weiterhin die Sicherung', async () => {
  const { wrapper, api } = await open(text('Datei'), {
    path,
    api: { preview: { readMarkdownDraft: async () => ({ draft }) } }
  })
  await wrapper.get('.recover-draft').trigger('click')
  const editing = useEditingStore()
  const allowed = editing.confirmLeave()
  await flushPromises()
  editing.asking!.resolve('discard')
  expect(await allowed).toBe(true)
  expect(api.preview.writeMarkdownDraft).toHaveBeenCalledWith({ path, draft: null, expected: 'alt' })
})
