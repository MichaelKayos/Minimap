import { describe, expect, it } from 'vitest'
import { EditorView, runScopeHandlers } from '@codemirror/view'
import { EditorSelection, EditorState } from '@codemirror/state'
import { undo } from '@codemirror/commands'
import { mountWithApp } from '@tests/unit/mount'
import MarkdownEditor from '@src/renderer/src/components/preview/MarkdownEditor.vue'

function editor(text: string, editable = true) {
  const { wrapper } = mountWithApp(MarkdownEditor, { props: { text, editable }, attach: true })
  const view = EditorView.findFromDOM(wrapper.get('.cm-editor').element as HTMLElement)!
  const key = (key: string, shiftKey = false) =>
    runScopeHandlers(view, new KeyboardEvent('keydown', { key, shiftKey }), 'editor')
  view.dispatch({ selection: { anchor: view.state.doc.length } })
  return { wrapper, view, key }
}

describe('Schreiben in Markdown', () => {
  it('umschließt mehrere Auswahlen über die Leiste und erhält die Richtung', async () => {
    const { wrapper, view } = editor('eins zwei')
    await wrapper.get('input[name=toolbar]').setValue(true)
    view.dispatch({ selection: EditorSelection.create([EditorSelection.range(4, 0), EditorSelection.range(5, 9)]) })
    await wrapper.get('button[data-format=bold]').trigger('click')
    expect(view.state.doc.toString()).toBe('**eins** **zwei**')
    expect(view.state.selection.ranges.map((r) => [r.anchor, r.head])).toEqual([
      [6, 2],
      [11, 15]
    ])
    expect(undo(view)).toBe(true)
    expect(view.state.doc.toString()).toBe('eins zwei')
    wrapper.unmount()
  })

  it.each([
    ['lists', '- außen\n  - innen', '\n  - '],
    ['numbers', '3. Punkt', '\n4. '],
    ['tasks', '- [x] Fertig', '\n- [ ] '],
    ['quotes', '> Zitat', '\n> '],
    ['fences', '  ~~~js', '\n  \n  ~~~'],
    ['indent', '  Text', '\n  ']
  ] as const)('schaltet die Hilfe %s einzeln ab', async (name, source, suffix) => {
    const { wrapper, view, key } = editor(source)
    key('Enter')
    expect(view.state.doc.toString()).toBe(source + suffix)
    expect(undo(view)).toBe(true)
    await wrapper.get('.writing-options').trigger('click')
    await wrapper.get('input[name=' + name + ']').setValue(false)
    await wrapper.get('dialog button.primary').trigger('click')
    key('Enter')
    expect(view.state.doc.toString()).not.toBe(source + suffix)
    wrapper.unmount()
  })

  it('springt mit Tab und Umschalt+Tab über die Trennzeile hinweg und lässt geschützte Rohre stehen', () => {
    const { wrapper, view, key } = editor('| A | B |\n| --- | --- |\n| C\\|D | E |')
    view.dispatch({ selection: { anchor: 6 } })
    key('Tab')
    expect(view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to)).toBe('C\\|D')
    key('Tab', true)
    expect(view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to)).toBe('B')
    wrapper.unmount()
  })

  it('setzt eine URL über eine Auswahl und stellt sie in einem Schritt wieder her', () => {
    const { wrapper, view } = editor('ein Link')
    view.dispatch({ selection: { anchor: 4, head: 8 } })
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => 'https://example.org/a' } })
    view.contentDOM.dispatchEvent(event)
    expect(view.state.doc.toString()).toBe('ein [Link](https://example.org/a)')
    expect(undo(view)).toBe(true)
    expect(view.state.doc.toString()).toBe('ein Link')
    wrapper.unmount()
  })

  it('schaltet die Tabellennavigation unabhängig vom Einzug ab', async () => {
    const { view, wrapper, key } = editor('| A | B |\n| --- | --- |\n| C | D |')
    await wrapper.get('.writing-options').trigger('click')
    await wrapper.get('input[name=tables]').setValue(false)
    await wrapper.get('dialog button.primary').trigger('click')
    view.dispatch({ selection: { anchor: 2 } })
    key('Tab')
    expect(view.state.selection.main.empty).toBe(true)
    expect(view.state.doc.toString()).toMatch(/^\s+\| A/)
    wrapper.unmount()
  })

  it('unterlässt auf Wunsch das Umschließen und verwendet eingefügte Adressen als Text', async () => {
    const { view, wrapper } = editor('Wort')
    await wrapper.get('.writing-options').trigger('click')
    await wrapper.get('input[name=urls]').setValue(false)
    await wrapper.get('input[name=wrap]').setValue(false)
    await wrapper.get('dialog button.primary').trigger('click')
    view.dispatch({ selection: { anchor: 0, head: 4 } })
    const handlers = view.state.facet(EditorView.inputHandler)
    expect(handlers.some((handle) => handle(view, 0, 4, '*', () => view.state.update({})))).toBe(false)
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', 'https://example.org/a')
    view.contentDOM.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }))
    expect(view.state.doc.toString()).toBe('https://example.org/a')
    wrapper.unmount()
  })

  it('bietet bei Schreibschutz keine Formatierung an', () => {
    const { wrapper, view } = editor('lesen', false)
    expect(wrapper.find('input[name=toolbar]').exists()).toBe(false)
    expect(view.state.facet(EditorState.readOnly)).toBe(true)
    wrapper.unmount()
  })
})
