import { Prec, StateEffect, StateField, type EditorState, type Transaction } from '@codemirror/state'
import { keymap } from '@codemirror/view'
import { syntaxTree } from '@codemirror/language'
import {
  autocompletion,
  closeCompletion,
  snippet,
  type Completion,
  type CompletionSource
} from '@codemirror/autocomplete'
import type { FilesMessages } from '../../../shared/i18n/de/files'

type Labels = FilesMessages['writing']
const dismiss = StateEffect.define<null>()
const query = /^[\p{L}\p{M}\d -]*$/u

function atCommand(tr: Transaction, active: boolean) {
  const { main, ranges } = tr.newSelection
  const line = tr.newDoc.lineAt(main.head)
  if (ranges.length !== 1 || !main.empty || line.to !== main.head) return false
  return active ? line.text.startsWith('/') && query.test(line.text.slice(1)) : line.text === '/'
}

/** Eine eingelesene Zeile oder ein eingefügter Pfad ist kein Aufruf. */
const invoked = StateField.define<boolean>({
  create: () => false,
  update(active, tr) {
    if (tr.effects.some((effect) => effect.is(dismiss))) return false
    if (!tr.docChanged) return active && !tr.selection
    if (!tr.isUserEvent('input.type') && !(active && tr.isUserEvent('delete.backward'))) return false
    const before = tr.startState.selection.main
    if (!active && (!before.empty || tr.startState.doc.lineAt(before.head).length)) return false
    return atCommand(tr, active)
  }
})

export function inCode(state: EditorState, position: number) {
  let node = syntaxTree(state).resolve(position, -1)
  for (;;) {
    if (['FencedCode', 'CodeBlock', 'InlineCode'].includes(node.name)) return true
    if (!node.parent) return false
    node = node.parent
  }
}

/** Vorlagen mit echten CodeMirror-Feldern. Tab und Umschalt+Tab wechseln die Auswahl. */
function blocks({ actions, blocks: b }: Labels): Completion[] {
  const field = (name: string) => '#{' + name + '}'
  const text = field(b.text)
  const templates = [
    [b.heading, '## ' + field(b.title)],
    [actions.bullet, '- ' + text],
    [actions.ordered, '1. ' + text],
    [actions.task, '- [ ] ' + text],
    [actions.quote, '> ' + text],
    [actions.link, '[' + text + '](' + field(b.target) + ')'],
    [actions.image, '![' + field(b.alt) + '](' + field(b.path) + ')'],
    [actions.fence, '```' + field(b.language) + '\n' + field(actions.code) + '\n```'],
    [
      actions.table,
      '| ' + field(b.first) + ' | ' + field(b.second) + ' |\n| --- | --- |\n| ' + field(b.value) + ' |  |'
    ],
    [b.notice, '> [!NOTE]\n> ' + text],
    [b.rule, '---']
  ] as const
  return templates.map(([label, template]) => {
    const insert = snippet(template + '#{}')
    return { label, type: 'text', apply: (view, completion, from, to) => insert(view, completion, from - 1, to) }
  })
}

function slashSource(labels: Labels): CompletionSource {
  const options = blocks(labels)
  return ({ state, pos }) => {
    if (!state.field(invoked) || inCode(state, pos)) return null
    return { from: state.doc.lineAt(pos).from + 1, options, validFor: query }
  }
}

export function blockCompletion(labels: Labels, enabled: boolean, suggestions: CompletionSource) {
  return [
    invoked,
    Prec.highest(
      keymap.of([
        {
          key: 'Escape',
          run(view) {
            if (!view.state.field(invoked) || !closeCompletion(view)) return false
            view.dispatch({ effects: dismiss.of(null) })
            return true
          }
        }
      ])
    ),
    autocompletion({
      override: enabled ? [slashSource(labels), suggestions] : [suggestions],
      interactionDelay: 0,
      activateOnTypingDelay: 60,
      icons: false
    })
  ]
}
