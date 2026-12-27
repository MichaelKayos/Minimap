import { onScopeDispose, ref, watch } from 'vue'
import { completionStatus, startCompletion } from '@codemirror/autocomplete'
import type { EditorView } from '@codemirror/view'
import { api } from '../app/api'
import { useEnvironmentStore } from '../stores/environment'
import { useExplorerStore } from '../stores/explorer'
import { linkCompletions, type SuggestionIndex } from '../preview/markdown-suggestions'

/** Eine laufende Abfrage je Editor teilen. Ein Wechsel der Quelle verwirft auch verspätete Antworten. */
export function useMarkdownSuggestions(path: () => string | undefined, editor: () => EditorView | undefined) {
  const environment = useEnvironmentStore()
  const explorer = useExplorerStore()
  const blocked = ref(false)
  const incomplete = ref(false)
  let current: Promise<SuggestionIndex> | undefined
  let expires = 0
  let revision = 0

  async function read() {
    if (!environment.environment?.path) return undefined
    const here = revision
    if (!current || Date.now() > expires) {
      expires = Infinity
      current = api.search
        .markdownSuggestions()
        .catch(() => ({ documents: [], files: [], truncated: true }))
        .finally(() => {
          if (here === revision) expires = Date.now() + 3000
        })
    }
    const result = await current
    if (here !== revision) return undefined
    incomplete.value = result.truncated
    return result
  }

  function invalidate() {
    current = undefined
    revision++
    blocked.value = false
    incomplete.value = false
  }

  watch([path, () => environment.environment?.path, () => explorer.rows], () => {
    const view = editor()
    const active = current && view && completionStatus(view.state)
    invalidate()
    if (active && view) {
      // Auch noch laufende Quellen abbrechen, sonst wartet CodeMirror auf die alte Umgebung.
      view.dispatch({ selection: view.state.selection })
      startCompletion(view)
    }
  })
  onScopeDispose(invalidate)

  const suggestions = linkCompletions({
    path,
    read,
    blocked: (value) => {
      blocked.value = value
      incomplete.value = false
    }
  })
  return { suggestions, blocked, incomplete }
}
