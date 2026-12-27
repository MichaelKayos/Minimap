import { describe, expect, it, vi } from 'vitest'
import { EditorView } from '@codemirror/view'
import { undo } from '@codemirror/commands'
import { mountWithApp } from '@tests/unit/mount'
import MarkdownEditor from '@src/renderer/src/components/preview/MarkdownEditor.vue'

function open(mode: 'paste' | 'drop' = 'paste') {
  const { wrapper, api } = mountWithApp(MarkdownEditor, {
    props: { path: 'docs/Mein Plan.md', text: 'Titel', editable: true },
    attach: true
  })
  const view = EditorView.findFromDOM(wrapper.get('.cm-editor').element as HTMLElement)!
  view.dispatch({ selection: { anchor: 5 } })
  const file = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'Kopie.png', { type: 'image/png' })
  const event = new Event(mode, { bubbles: true, cancelable: true })
  Object.defineProperty(event, mode === 'paste' ? 'clipboardData' : 'dataTransfer', { value: { files: [file] } })
  view.contentDOM.dispatchEvent(event)
  return { wrapper, api, view, event }
}

describe('Bilder in Markdown einfügen', () => {
  it.each(['paste', 'drop'] as const)(
    'legt eine Kopie per %s erst nach Bestätigung an und verlinkt den vergebenen Namen',
    async (mode) => {
      const { wrapper, api, view, event } = open(mode)
      try {
        await vi.waitFor(() => expect(wrapper.find('dialog').exists()).toBe(true))
        expect(event.defaultPrevented).toBe(true)
        expect(api.preview.saveDocumentImage).not.toHaveBeenCalled()
        expect(wrapper.get<HTMLInputElement>('input[name=folder]').element.value).toBe('assets/Mein Plan')
        await wrapper.get('input[name=name]').setValue('Mein Bild')
        await wrapper.get('input[name=folder]').setValue('Bilder')
        api.preview.saveDocumentImage.mockResolvedValue({ path: 'Bilder/Mein Bild-2.png' })
        await wrapper.get('dialog form').trigger('submit')
        await vi.waitFor(() => expect(view.state.doc.toString()).toBe('Titel![Mein Bild](Bilder/Mein%20Bild-2.png)'))
        expect(api.preview.saveDocumentImage).toHaveBeenCalledWith({
          path: 'docs/Mein Plan.md',
          name: 'Mein Bild',
          folder: 'Bilder',
          data: expect.any(Uint8Array)
        })
        expect(api.settings.set).not.toHaveBeenCalled()
        expect(undo(view)).toBe(true)
        expect(view.state.doc.toString()).toBe('Titel')
        expect(api.preview.saveDocumentImage).toHaveBeenCalledOnce()
      } finally {
        wrapper.unmount()
      }
    }
  )

  it('ersetzt keine fremde Änderung während des Speicherns und nennt den Ablageort', async () => {
    const { wrapper, view, api } = open()
    try {
      await vi.waitFor(() => expect(wrapper.find('dialog').exists()).toBe(true))
      let saved!: (result: { path: string }) => void
      api.preview.saveDocumentImage.mockReturnValueOnce(
        new Promise((resolve) => {
          saved = resolve
        })
      )
      await wrapper.get('dialog form').trigger('submit')
      await vi.waitFor(() => expect(api.preview.saveDocumentImage).toHaveBeenCalledOnce())
      await wrapper.setProps({ text: 'Extern geändert' })
      saved({ path: 'Bilder/Kopie.png' })
      await vi.waitFor(() => expect(wrapper.get('[role=alert]').text()).toContain('Bilder/Kopie.png'))
      expect(view.state.doc.toString()).toBe('Extern geändert')
      expect(wrapper.emitted('input')).toBeUndefined()
    } finally {
      wrapper.unmount()
    }
  })

  it('belässt den Entwurf bei einer Ablehnung unverändert', async () => {
    const { wrapper, api, view } = open()
    try {
      await vi.waitFor(() => expect(wrapper.find('dialog').exists()).toBe(true))
      api.preview.saveDocumentImage.mockResolvedValue({ reason: 'no-space' })
      await wrapper.get('dialog form').trigger('submit')
      await vi.waitFor(() => expect(wrapper.find('[role=alert]').exists()).toBe(true))
      expect(view.state.doc.toString()).toBe('Titel')
      expect(wrapper.emitted('input')).toBeUndefined()
    } finally {
      wrapper.unmount()
    }
  })
})
