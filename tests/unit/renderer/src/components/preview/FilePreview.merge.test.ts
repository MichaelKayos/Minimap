import { flushPromises } from '@vue/test-utils'
import { it, expect, vi } from 'vitest'
import { open, sourceEditor, text } from './file-preview.testutil'

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)
const path = 'Plan.md'
const base = 'A\nB\nC'
const mine = 'Meins\nB\nC'

async function editing() {
  const view = await open(text(base), { path })
  await view.wrapper.get('[data-mode=source]').trigger('click')
  await vi.dynamicImportSettled()
  const editor = await sourceEditor(view.wrapper)
  editor.dispatch({ changes: { from: 0, to: base.length, insert: mine } })
  await flushPromises()
  return { ...view, editor }
}

it('schreibt getrennte Änderungen nur gegen die zuletzt verglichene Fassung', async () => {
  const { wrapper, send, api } = await editing()
  await send(text('A\nB\nFremd', 'h2'))
  await wrapper.get('.compare-versions').trigger('click')
  expect(wrapper.get<HTMLTextAreaElement>('textarea.merge-result').element.value).toBe('Meins\nB\nFremd')
  api.preview.save.mockResolvedValue({ ok: true, hash: 'h3' })
  await wrapper.get('.merge-save').trigger('click')
  await flushPromises()
  expect(api.preview.save).toHaveBeenCalledExactlyOnceWith({
    path,
    text: 'Meins\nB\nFremd',
    expectedHash: 'h2',
    overwrite: false
  })
  expect(wrapper.find('.dirty').exists()).toBe(false)
})

it('lässt Überschneidungen bearbeiten, blockiert eine veraltete Wahl und erhält beim Abbrechen den Entwurf', async () => {
  const { wrapper, send, api, editor } = await editing()
  await send(text('Sie\nB\nC', 'h2'))
  await wrapper.get('.compare-versions').trigger('click')
  await wrapper.get('.merge-result').setValue('Beide\nB\nC')
  api.emit('app.commandRequested', 'save')
  await flushPromises()
  expect(api.preview.save).not.toHaveBeenCalled()
  await send(text('Dritte\nB\nC', 'h3'))
  expect(wrapper.get('.merge-save').attributes('disabled')).toBeDefined()
  expect(wrapper.get<HTMLTextAreaElement>('textarea.merge-result').element.value).toBe('Beide\nB\nC')
  await wrapper.get('.merge-cancel').trigger('click')
  expect(editor.state.doc.toString()).toBe(mine)
  await wrapper.get('.compare-versions').trigger('click')
  expect(wrapper.get('.merge-theirs').text()).toContain('Dritte')
  expect(api.preview.save).not.toHaveBeenCalled()
})

it('erhält bei einem Schreibkonflikt beide Stände und überschreibt niemals selbst', async () => {
  const { wrapper, send, api, editor } = await editing()
  await send(text('Sie\nB\nC', 'h2'))
  await wrapper.get('.compare-versions').trigger('click')
  await wrapper.get('.merge-result').setValue('Beide\nB\nC')
  api.preview.save.mockResolvedValue({ ok: false, reason: 'changed', message: 'Geändert' })
  await wrapper.get('.merge-save').trigger('click')
  await flushPromises()
  expect(api.preview.save).toHaveBeenCalledExactlyOnceWith({
    path,
    text: 'Beide\nB\nC',
    expectedHash: 'h2',
    overwrite: false
  })
  expect(editor.state.doc.toString()).toBe(mine)
  expect(wrapper.find('.merge-error').exists()).toBe(true)
  expect(wrapper.get<HTMLTextAreaElement>('textarea.merge-result').element.value).toBe('Beide\nB\nC')
})

it('bietet bei eindeutiger Umbenennung das Ziel an und behält die lokale Fassung', async () => {
  const { wrapper, send, api, editor } = await editing()
  await send({ kind: 'unavailable', reason: 'missing', movedTo: 'Neu.md' })
  expect(wrapper.get('.open-renamed').text()).toContain('Neu.md')
  expect(editor.state.doc.toString()).toBe(mine)
  expect(api.preview.save).not.toHaveBeenCalled()
})
