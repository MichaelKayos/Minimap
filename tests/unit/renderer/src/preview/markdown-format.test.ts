import { describe, expect, it } from 'vitest'
import { EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { undo } from '@codemirror/commands'
import { acceleratorOf } from '@src/shared/command-keys'
import { appMenuCommands } from '@src/shared/app-menu-commands'
import { uiCommands } from '@src/shared/commands'
import { markdownExtensions } from '@src/renderer/src/preview/markdown-editor'
import { applyFormat, shortcuts, formatShortcut } from '@src/renderer/src/preview/markdown-format'
import { writingDefaults, writingExtensions } from '@src/renderer/src/preview/markdown-writing'

describe('Formatbefehle der Markdown-Quelle', () => {
  it.each(['darwin', 'win32', 'linux'] as const)('prüft Kürzel und Rückgängig unter %s', (host) => {
    const reserved = Object.values({ ...appMenuCommands, ...uiCommands }).flatMap((command) =>
      'keys' in command ? [acceleratorOf(command.keys, host)] : []
    )
    const view = new EditorView({
      doc: '  Wort',
      extensions: [markdownExtensions(), writingExtensions(writingDefaults(), host)]
    })
    try {
      for (const [action, spec] of Object.entries(shortcuts)) {
        const key = acceleratorOf(spec, host)
        expect(reserved).not.toContain(key)
        const modifiers = {
          key: key.at(-1)!.toLowerCase(),
          ctrlKey: host !== 'darwin',
          metaKey: host === 'darwin',
          shiftKey: false,
          altKey: key.includes('Alt')
        }
        expect(formatShortcut(modifiers, host)).toBe(action)
        expect(formatShortcut({ ...modifiers, isComposing: true }, host)).toBeUndefined()
        view.dispatch({ selection: { anchor: 2, head: 6 } })
        view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { ...modifiers, bubbles: true, cancelable: true }))
        expect(view.state.doc.toString()).not.toBe('  Wort')
        expect(view.state.doc.toString().startsWith('  ')).toBe(true)
        const { from, to } = view.state.selection.main
        expect(view.state.sliceDoc(from, to)).toBe('Wort')
        expect(undo(view)).toBe(true)
        expect(view.state.doc.toString()).toBe('  Wort')
      }
    } finally {
      view.destroy()
    }
  })
  it.each([
    ['h3', '  ### Wort'],
    ['bold', '  **Wort**'],
    ['italic', '  *Wort*'],
    ['strike', '  ~~Wort~~'],
    ['link', '  [Wort]()'],
    ['image', '  ![Wort]()'],
    ['code', '  `Wort`'],
    ['bullet', '  - Wort'],
    ['ordered', '  1. Wort'],
    ['task', '  - [ ] Wort'],
    ['quote', '  > Wort'],
    ['fence', '  ~~~\n  Wort\n  ~~~'.replaceAll('~', '`')],
    ['table', '  | Wort |  |\n  | --- | --- |\n  |  |  |']
  ] as const)('erhält bei %s den Einzug und die Rückwärtsauswahl', (action, expected) => {
    const view = new EditorView({ doc: '  Wort' })
    try {
      view.dispatch({ selection: { anchor: 6, head: 2 } })
      expect(applyFormat(view, action)).toBe(true)
      expect(view.state.doc.toString()).toBe(expected)
      const { head, anchor } = view.state.selection.main
      expect(view.state.sliceDoc(head, anchor)).toBe('Wort')
    } finally {
      view.destroy()
    }
  })
  it('umschließt auf Wunsch die Auswahl mit dem getippten Zeichen und entfernt die Markierung auf Befehl', () => {
    const view = new EditorView({ doc: 'Wort', extensions: writingExtensions(writingDefaults(), 'win32') })
    try {
      view.dispatch({ selection: { anchor: 0, head: 4 } })
      const handle = view.state.facet(EditorView.inputHandler)[0]!
      expect(handle(view, 0, 4, '*', () => view.state.update({}))).toBe(true)
      expect(view.state.doc.toString()).toBe('*Wort*')
      applyFormat(view, 'italic')
      expect(view.state.doc.toString()).toBe('Wort')
    } finally {
      view.destroy()
    }
  })
  it('lässt die Auswahl im Schreibschutz unverändert', () => {
    const view = new EditorView({ doc: 'Wort', extensions: EditorState.readOnly.of(true) })
    expect(applyFormat(view, 'task')).toBe(false)
    expect(view.state.doc.toString()).toBe('Wort')
    view.destroy()
  })
})
