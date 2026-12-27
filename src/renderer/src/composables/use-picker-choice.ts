import { computed, ref } from 'vue'
import type { Session } from '../../../shared/session'
import { startNewDrag, startSessionDrag, startShellDrag } from '../explorer/file-drag'
import type { Edge } from '../frame/layout'
import {
  edgeOfKey,
  pickerSelection,
  placementOf,
  pressedKey,
  type NewKind,
  type PickerChoice
} from '../sessions/session-picker'
import type { useDragStore } from '../stores/drag'

type Drag = ReturnType<typeof useDragStore>
type NewCard = { what: NewKind; blocked: boolean }

/** Was die Wahl braucht; die Komponente reicht Store und Listen herein. */
interface ChoiceSources {
  sessions: () => readonly Session[]
  unavailable: (session: Session) => boolean
  shellAvailable: (id: string) => boolean
  newCards: () => readonly NewCard[]
  /** Für ein leeres Feld: Die Wahl kommt hinein, statt daneben. */
  into: () => boolean
  /** Nach der Wahl der Fokus auf den ersten Knopf zum Platzieren. */
  focusPlacement: () => Promise<void>
}

type ChoiceActions = Pick<
  Drag,
  | 'sessionDragStarted'
  | 'chooseNewAtEdge'
  | 'chooseShellAtEdge'
  | 'chooseSessionAtEdge'
  | 'chooseShellInto'
  | 'chooseSessionInto'
>

/**
 * Wählen und Ziehen im Popup „Daneben“ (infrastructure/24): eine Session, ein Terminal oder eine
 * Karte für Neues wählen und an eine Seite legen (Knopf oder Pfeiltaste) oder in ein leeres
 * Feld; oder den Eintrag an einen Rand ziehen. Gesperrtes lässt sich weder wählen noch ziehen.
 */
export function usePickerChoice(sources: ChoiceSources, actions: ChoiceActions) {
  const choice = ref<PickerChoice>()
  const selection = computed(() =>
    pickerSelection(choice.value, {
      sessions: sources.sessions(),
      newCards: sources.newCards(),
      unavailable: sources.unavailable,
      shellAvailable: sources.shellAvailable
    })
  )
  /** Noch nichts gewählt, oder das Gewählte geht nicht (mehr). */
  const cannotChoose = computed(() => selection.value.blocked)
  const pressed = computed(() => pressedKey(choice.value))

  async function pick(next: PickerChoice): Promise<void> {
    choice.value = next
    await sources.focusPlacement()
  }
  async function select(session: Session): Promise<void> {
    if (!sources.unavailable(session)) await pick({ kind: 'session', id: session.id })
  }
  async function selectShell(shell: { id: string }): Promise<void> {
    if (sources.shellAvailable(shell.id)) await pick({ kind: 'shell', id: shell.id })
  }
  async function selectNew(card: NewCard): Promise<void> {
    if (!card.blocked) await pick({ kind: 'new', what: card.what })
  }

  /** Legt die Wahl an die Seite `at` oder in das leere Feld. */
  function place(at: Edge | 'into'): void {
    const placement = placementOf(selection.value, at)
    if (!placement) return
    switch (placement.kind) {
      case 'new':
        return actions.chooseNewAtEdge(placement.edge, placement.what)
      case 'shell':
        return placement.at === 'into'
          ? actions.chooseShellInto(placement.id)
          : actions.chooseShellAtEdge(placement.at, placement.id)
      case 'session':
        return placement.at === 'into'
          ? actions.chooseSessionInto(placement.id)
          : actions.chooseSessionAtEdge(placement.at, placement.id)
    }
  }
  const choose = (edge: Edge): void => place(edge)
  const chooseInto = (): void => place('into')
  /** Mit gewählter Session oder Karte legen die Pfeiltasten sie an die Seite, wie die Knöpfe. */
  function chooseByArrow(event: KeyboardEvent): void {
    const edge = edgeOfKey(event.key)
    if (!edge || sources.into() || cannotChoose.value || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    choose(edge)
  }

  function dragStart(event: DragEvent, session: Session): void {
    if (sources.unavailable(session) || !event.dataTransfer) return event.preventDefault()
    startSessionDrag(event.dataTransfer, session.id)
    actions.sessionDragStarted({ sessionId: session.id })
  }
  function dragShellStart(event: DragEvent, shell: { id: string }): void {
    if (!sources.shellAvailable(shell.id) || !event.dataTransfer) return event.preventDefault()
    startShellDrag(event.dataTransfer, shell.id)
    actions.sessionDragStarted({ shellId: shell.id })
  }
  function dragNewStart(event: DragEvent, card: NewCard): void {
    if (card.blocked || !event.dataTransfer) return event.preventDefault()
    startNewDrag(event.dataTransfer, card.what)
    actions.sessionDragStarted({ fresh: card.what })
  }

  return {
    cannotChoose,
    pressed,
    pick,
    select,
    selectShell,
    selectNew,
    choose,
    chooseInto,
    chooseByArrow,
    dragStart,
    dragShellStart,
    dragNewStart
  }
}
