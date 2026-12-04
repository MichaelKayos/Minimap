/**
 * Das offene Textfeld eines Textknotens. Getippt wird nur im Feld; ins Dokument kommt der Text nach 2 s
 * ohne Tippen oder beim Schließen. Eine Sitzung ist eine Gruppe fürs Rückgängigmachen, und solange sie
 * offen ist, hält das Dokument den Knoten, damit Änderungen von außen daran warten.
 */
import { ref, type Ref } from 'vue'

export const TEXT_COMMIT_MS = 2000

export interface TextEditDeps {
  /** Der Text im Dokument; `undefined`, wenn es den Knoten nicht mehr gibt. */
  textOf(id: string): string | undefined
  commit(id: string, text: string, undoGroup: string): void
  hold(id: string | undefined): void
  setTimer(fn: () => void, ms: number): () => void // für Tests ersetzbar
}

export interface TextEdit {
  readonly editing: Ref<string | undefined>
  readonly draft: Ref<string>
  begin(id: string): void
  /** Es wurde getippt: Die Übernahme beginnt von vorn zu zählen. */
  typed(): void
  end(): void
}

export function createTextEdit(deps: TextEditDeps): TextEdit {
  const editing = ref<string | undefined>()
  const draft = ref('')
  let sessions = 0
  let group = ''
  let cancel: (() => void) | undefined

  function commit(): void {
    cancel?.()
    cancel = undefined
    const id = editing.value
    if (id === undefined) return
    const current = deps.textOf(id)
    if (current === undefined || current === draft.value) return
    deps.commit(id, draft.value, group)
  }

  function end(): void {
    if (editing.value === undefined) return
    commit()
    editing.value = undefined
    deps.hold(undefined)
  }

  return {
    editing,
    draft,
    begin(id) {
      if (editing.value === id) return
      end()
      const current = deps.textOf(id)
      if (current === undefined) return
      draft.value = current
      group = `text:${id}:${++sessions}`
      editing.value = id
      deps.hold(id)
    },
    typed() {
      cancel?.()
      cancel = deps.setTimer(commit, TEXT_COMMIT_MS)
    },
    end
  }
}
