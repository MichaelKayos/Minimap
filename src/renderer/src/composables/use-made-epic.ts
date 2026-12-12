import { ref, type Ref } from 'vue'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { isNewEpic, noEpicChoice, type EpicChoice } from '../workflow/epic-field'

/** `ok`: die ID des Epics; sonst der Text für den Dialog. */
type MadeEpic = { ok: true; id: string } | { ok: false; message: string }

/**
 * Ein Epic, das ein Dialog für „Neues Epic …“ anlegt, bevor er das Feature
 * schreibt (workflow-board/50): Scheitert das Schreiben danach, bleibt es
 * gewählt, und ein zweiter Versuch legt kein zweites an. Wer abbricht oder ein
 * anderes Epic speichert, nimmt das angelegte, noch leere wieder heraus.
 */
export function useMadeEpic() {
  const board = useWorkflowStateStore()
  /** Das angelegte Epic, solange das Schreiben fehlte. */
  const made = ref<string>()

  /** Legt das Epic an und merkt es. */
  async function make(title: string, description: string): Promise<MadeEpic> {
    const added = await board.epicWork.addEpic(title, description)
    if (added.ok) made.value = added.id
    return added
  }

  /** Die ID der Wahl im Feld „Epic“; „Neues Epic …“ wird dafür angelegt und steht danach als gewählt im Feld. */
  async function chosenId(choice: Ref<EpicChoice>): Promise<MadeEpic> {
    if (!isNewEpic(choice.value)) return { ok: true, id: choice.value.value }
    const added = await make(choice.value.title, choice.value.description)
    if (added.ok) choice.value = noEpicChoice(added.id)
    return added
  }

  /** Geschrieben mit `epicId`: Ein vorher angelegtes, anderes Epic bleibt leer und geht wieder. */
  function settle(epicId: string): void {
    if (made.value && made.value !== epicId) void board.epicWork.discardEmptyEpic(made.value)
    made.value = undefined
  }

  /** Schließen ohne Schreiben: Das angelegte, noch leere Epic geht wieder. */
  function discard(): void {
    if (made.value) void board.epicWork.discardEmptyEpic(made.value)
  }

  return { made, make, chosenId, settle, discard }
}
