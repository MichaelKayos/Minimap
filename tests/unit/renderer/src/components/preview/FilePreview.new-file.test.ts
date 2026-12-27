/**
 * Eine neue Markdown-Datei aus „Hinzufügen“ (native-agent-sessions/57): Das Feld zeigt statt „fehlt“ einen leeren,
 * bearbeitbaren Editor und legt die Datei erst beim Speichern an, ohne eine zu überschreiben.
 */
import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { mountWithApp } from '@tests/unit/mount'
import type { FilePreview as Preview } from '@src/shared/explorer'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import FilePreview from '@src/renderer/src/components/preview/FilePreview.vue'
import DocumentActions from '@src/renderer/src/components/preview/DocumentActions.vue'
import { sourceEditor, text } from './file-preview.testutil'

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)

const path = '.wt/a/AGENTS.md'
const missing: Preview = { kind: 'unavailable', reason: 'missing' }

it('öffnet bearbeitbar, speichert ohne erwartete Datei und ist danach eine gewöhnliche Datei', async () => {
  const pinia = createPinia()
  setActivePinia(pinia)
  useSettingsStore().values.markdownMode = 'source'
  const edits = useEditingStore()
  edits.startNewFile(path)
  const { wrapper, api } = mountWithApp(FilePreview, { props: { pane: 'p1', path }, pinia })
  const send = async (preview: Preview) => {
    api.emit('preview.update', { slot: 'p1', path, preview })
    await flushPromises()
  }
  await send(missing)
  await vi.dynamicImportSettled()
  const editor = await sourceEditor(wrapper)
  expect(editor.state.readOnly).toBe(false)
  expect(wrapper.text()).not.toContain('gibt es nicht')
  expect(wrapper.findComponent(DocumentActions).props('opening')).toBeUndefined()

  editor.dispatch({ changes: { from: 0, insert: '# Regeln' } })
  await flushPromises()
  api.preview.save.mockResolvedValue({ ok: true, hash: 'h1' })
  api.emit('app.commandRequested', 'save')
  await flushPromises()
  expect(api.preview.save).toHaveBeenCalledWith({ path, text: '# Regeln', expectedHash: null, overwrite: false })

  // Der Hauptprozess meldet die gespeicherte Datei: Sie ist nicht mehr neu und die erste Fassung für den Vergleich.
  await send(text('# Regeln', 'h1'))
  expect(edits.isNewFile(path)).toBe(false)
  expect(wrapper.find('.dirty').exists()).toBe(false)
  expect(wrapper.findComponent(DocumentActions).props('opening')).toEqual({ path, revision: 'h1', text: '# Regeln' })
  expect(wrapper.findComponent(DocumentActions).props('diskHash')).toBe('h1')
  wrapper.unmount()
})

it('Cmd+S auf der unberührten neuen Datei legt sie leer an', async () => {
  const pinia = createPinia()
  setActivePinia(pinia)
  useSettingsStore().values.markdownMode = 'source'
  useEditingStore().startNewFile(path)
  const { wrapper, api } = mountWithApp(FilePreview, { props: { pane: 'p1', path }, pinia })
  api.emit('preview.update', { slot: 'p1', path, preview: missing })
  await flushPromises()
  api.preview.save.mockResolvedValue({ ok: true, hash: 'leer' })
  api.emit('app.commandRequested', 'save')
  await flushPromises()
  expect(api.preview.save).toHaveBeenCalledWith({ path, text: '', expectedHash: null, overwrite: false })
  wrapper.unmount()
})
