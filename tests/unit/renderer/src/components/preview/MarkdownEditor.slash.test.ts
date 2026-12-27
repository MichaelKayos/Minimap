import { describe, expect, it, vi } from 'vitest'
import { EditorView, runScopeHandlers } from '@codemirror/view'
import { completionStatus, currentCompletions, startCompletion } from '@codemirror/autocomplete'
import { mountWithApp } from '@tests/unit/mount'
import MarkdownEditor from '@src/renderer/src/components/preview/MarkdownEditor.vue'

function open(text = '') {
  const { wrapper } = mountWithApp(MarkdownEditor, { props: { text, editable: true }, attach: true })
  const view = EditorView.findFromDOM(wrapper.get('.cm-editor').element as HTMLElement)!
  view.dispatch({ selection: { anchor: view.state.doc.length } })
  const type = (input: string, userEvent = 'input.type') =>
    view.dispatch({ ...view.state.replaceSelection(input), userEvent })
  const key = (key: string, ctrlKey = false) =>
    runScopeHandlers(view, new KeyboardEvent('keydown', { key, ctrlKey }), 'editor')
  const active = () => vi.waitFor(() => expect(completionStatus(view.state)).toBe('active'))
  return { wrapper, view, type, key, active }
}

describe('Blockauswahl mit Schrägstrich', () => {
  it('filtert eine Vorlage, ersetzt den ganzen Befehl, bewegt die Auswahl und macht den Eintrag rückgängig', async () => {
    const { wrapper, view, type, key, active } = open('Text\n')
    try {
      type('/')
      await active()
      expect(currentCompletions(view.state).length).toBeGreaterThan(5)
      type('tab')
      await vi.waitFor(() => expect(currentCompletions(view.state).map((option) => option.label)).toEqual(['Tabelle']))
      expect(key('Enter')).toBe(true)
      expect(view.state.doc.toString()).toContain('Text\n| Spalte 1 | Spalte 2 |')
      const selected = () => view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to)
      expect(selected()).toBe('Spalte 1')
      expect(key('Tab')).toBe(true)
      expect(selected()).toBe('Spalte 2')
      expect(key('z', true)).toBe(true)
      expect(view.state.doc.toString()).toBe('Text\n/tab')
    } finally {
      wrapper.unmount()
    }
  })

  it('Escape lässt die getippte Quelle bestehen, auch wenn man danach weiterschreibt', async () => {
    const { wrapper, view, type, key, active } = open()
    try {
      type('/')
      await active()
      expect(key('Escape')).toBe(true)
      expect(completionStatus(view.state)).toBeNull()
      expect(view.state.doc.toString()).toBe('/')
      type('tab')
      startCompletion(view)
      await vi.waitFor(() => expect(completionStatus(view.state)).toBeNull())
    } finally {
      wrapper.unmount()
    }
  })

  it.each(['Pfad/Ordner', 'Ein Satz ', '  ', '~~~js\n', '    Code\n    '])(
    'öffnet keine Liste hinter %j',
    async (text) => {
      const { wrapper, view, type } = open(text)
      try {
        type('/')
        startCompletion(view)
        await vi.waitFor(() => expect(completionStatus(view.state)).toBeNull())
      } finally {
        wrapper.unmount()
      }
    }
  )

  it('öffnet keine Liste beim Einfügen eines absoluten Pfads oder vor bestehendem Text', async () => {
    const { wrapper, view, type } = open()
    try {
      type('/tmp/datei', 'input.paste')
      startCompletion(view)
      await vi.waitFor(() => expect(completionStatus(view.state)).toBeNull())
      view.dispatch({ selection: { anchor: 0 } })
      type('/')
      startCompletion(view)
      await vi.waitFor(() => expect(completionStatus(view.state)).toBeNull())
    } finally {
      wrapper.unmount()
    }
  })

  it('verwirft die Suche beim Weiterschreiben eines Pfads', async () => {
    const { wrapper, view, type, active } = open()
    try {
      type('/')
      await active()
      type('tmp/')
      await vi.waitFor(() => expect(completionStatus(view.state)).toBeNull())
      expect(view.state.doc.toString()).toBe('/tmp/')
    } finally {
      wrapper.unmount()
    }
  })

  it('lässt sich unabhängig von den übrigen Hilfen ausschalten', async () => {
    const { wrapper, view, type } = open()
    try {
      await wrapper.get('.writing-options').trigger('click')
      await wrapper.get('input[name=slash]').setValue(false)
      await wrapper.get('dialog button.primary').trigger('click')
      type('/')
      await vi.waitFor(() => expect(completionStatus(view.state)).toBeNull())
      expect(view.state.doc.toString()).toBe('/')
    } finally {
      wrapper.unmount()
    }
  })
})
