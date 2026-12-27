import { describe, it, expect } from 'vitest'
import { EditorView } from '@codemirror/view'
import { EditorSelection } from '@codemirror/state'
import { undo, redo } from '@codemirror/commands'
import { setSearchQuery, SearchQuery, replaceAll, openSearchPanel } from '@codemirror/search'
import { foldCode, foldedRanges, forceParsing } from '@codemirror/language'
import { mountWithApp } from '@tests/unit/mount'
import MarkdownEditor from '@src/renderer/src/components/preview/MarkdownEditor.vue'

function editor(editable = true) {
  const { wrapper } = mountWithApp(MarkdownEditor, {
    props: { text: '# Titel\nText Text\n\n## Ende', editable },
    attach: true
  })
  const view = EditorView.findFromDOM(wrapper.get('.cm-editor').element as HTMLElement)!
  return { view, wrapper }
}

describe('Markdown-Quelltext (dateien/65)', () => {
  it('unterstützt Mehrfachauswahl, Ersetzen und Rückgängig in derselben Sitzung', () => {
    const { view, wrapper } = editor()
    view.dispatch({ selection: EditorSelection.create([EditorSelection.range(8, 12), EditorSelection.range(13, 17)]) })
    expect(view.state.selection.ranges).toHaveLength(2)
    openSearchPanel(view)
    view.dispatch({ effects: setSearchQuery.of(new SearchQuery({ search: 'Text', replace: 'Neu' })) })
    expect(replaceAll(view)).toBe(true)
    expect(view.state.phrase('replaced $ matches', 2)).toBe('2 Treffer ersetzt')
    expect(view.state.phrase('replaced match on line $', 3)).toBe('Treffer in Zeile 3 ersetzt')
    expect(view.state.doc.toString()).toContain('Neu Neu')
    expect(wrapper.emitted('input')?.at(-1)?.[0]).toContain('Neu Neu')
    expect(undo(view)).toBe(true)
    expect(view.state.doc.toString()).toContain('Text Text')
    expect(redo(view)).toBe(true)
    wrapper.unmount()
  })
  it('begrenzt die Auswahl beim Nachladen eines kürzeren CRLF-Dokuments auf den normalisierten Text', async () => {
    const { view, wrapper } = editor(false)
    view.dispatch({ selection: { anchor: view.state.doc.length } })
    await wrapper.setProps({ text: 'a\r\nb\r\n' })
    expect(view.state.doc.toString()).toBe('a\nb\n')
    expect(view.state.selection.main.head).toBe(4)
    expect(wrapper.emitted('input')).toBeUndefined()
    wrapper.unmount()
  })

  it('faltet Abschnitte und zeigt auf Wunsch Leerzeichen', async () => {
    const { view, wrapper } = editor()
    const tools = wrapper.findAll('.source-tools button')
    expect(tools.map((button) => button.attributes('aria-label'))).toEqual(['Suchen', 'Schreibhilfen'])
    for (const tool of tools) expect(tool.attributes('title')).toBe(tool.attributes('aria-label'))
    // CodeMirror kann nach dem ersten Zeitfenster noch am Syntaxbaum arbeiten.
    await expect.poll(() => forceParsing(view, view.state.doc.length)).toBe(true)
    expect(foldCode(view)).toBe(true)
    expect(foldedRanges(view.state).size).toBe(1)
    await wrapper.get('input[type=checkbox]').setValue(true)
    expect(wrapper.find('.cm-highlightSpace').exists()).toBe(true)
    wrapper.unmount()
  })
  it('erlaubt schreibgeschützt nur das Suchen und zeigt neuen Text ohne Eingabe an', async () => {
    const { view, wrapper } = editor(false)
    expect(view.state.readOnly).toBe(true)
    expect(view.contentDOM.contentEditable).toBe('false')
    expect(view.contentDOM.tabIndex).toBe(0)
    view.focus()
    expect(document.activeElement).toBe(view.contentDOM)
    openSearchPanel(view)
    expect(wrapper.find('[name=replace]').exists()).toBe(false)
    await wrapper.setProps({ text: 'Neu' })
    expect(view.state.doc.toString()).toBe('Neu')
    expect(wrapper.emitted('input')).toBeUndefined()
    wrapper.unmount()
  })
})
