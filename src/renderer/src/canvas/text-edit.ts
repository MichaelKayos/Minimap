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
  /** Lässt sich der Stand ändern? Ruht die Datei (ungültig, gelöscht), bleibt der Text vorgemerkt. */
  canEdit(): boolean
  setTimer(fn: () => void, ms: number): () => void // für Tests ersetzbar
}

export interface TextEdit {
  readonly editing: Ref<string | undefined>
  readonly draft: Ref<string>
  begin(id: string): void
  /** Es wurde getippt: Die Übernahme beginnt von vorn zu zählen. */
  typed(): void
  end(): void
  /** Die Datei lässt sich wieder ändern: Vorgemerktes und offenes Feld kommen ins Dokument. */
  resume(): void
  /** Es gibt Text, der noch nicht im Dokument steht (vorgemerkt oder im offenen Feld). */
  hasUnsaved(): boolean
}

export function createTextEdit(deps: TextEditDeps): TextEdit {
  const editing = ref<string | undefined>()
  const draft = ref('')
  let sessions = 0
  let group = ''
  let cancel: (() => void) | undefined
  /** Text, der beim Schließen nicht ins Dokument konnte, weil die Datei ruhte. Er geht nie verloren. */
  const pending = new Map<string, { text: string; group: string }>()

  /** Ist `text` für `id` neu gegenüber dem Dokument? Ein fehlender Knoten zählt nicht. */
  function differs(id: string, text: string): boolean {
    const current = deps.textOf(id)
    return current !== undefined && current !== text
  }

  function commit(): void {
    cancel?.()
    cancel = undefined
    const id = editing.value
    if (id === undefined || !differs(id, draft.value)) return
    // Ruht die Datei, bleibt der Text im Feld; `end` und `resume` kümmern sich darum.
    if (deps.canEdit()) deps.commit(id, draft.value, group)
  }

  function end(): void {
    const id = editing.value
    if (id === undefined) return
    commit()
    if (differs(id, draft.value)) pending.set(id, { text: draft.value, group })
    else pending.delete(id)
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
      const kept = pending.get(id)
      pending.delete(id)
      draft.value = kept?.text ?? current
      group = kept?.group ?? `text:${id}:${++sessions}`
      editing.value = id
      deps.hold(id)
    },
    typed() {
      cancel?.()
      cancel = deps.setTimer(commit, TEXT_COMMIT_MS)
    },
    end,
    resume() {
      if (!deps.canEdit()) return
      for (const [id, { text, group: undoGroup }] of pending) {
        pending.delete(id)
        if (differs(id, text)) deps.commit(id, text, undoGroup)
      }
      commit()
    },
    hasUnsaved() {
      const id = editing.value
      return pending.size > 0 || (id !== undefined && differs(id, draft.value))
    }
  }
}
