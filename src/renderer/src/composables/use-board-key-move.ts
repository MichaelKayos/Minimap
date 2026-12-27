import { ref, watch } from 'vue'
import type { HostInfo } from '../../../shared/host'
import type { Ticket, WorkflowConfig } from '../../../shared/workflow/model'
import type { MoveRefusal } from '../../../shared/workflow/board'
import { keyMoveDirection, keyMovePlan, moveRefusalText } from '../workflow/board-view'
import { cancelableTimer } from '../util/timer'
import { useMessages } from './use-i18n'

/** Wie lange der Fokus auf den neuen Stand wartet; kommt er nie, verschiebt ein späteres Neuzeichnen nichts mehr. */
const REFOCUS_MS = 3_000

/** Was das Schieben mit der Tastatur braucht; das Board reicht Stores und DOM herein. */
export interface BoardKeyMoveServices {
  host: HostInfo['id']
  config: () => WorkflowConfig | undefined
  sunset: () => boolean
  refusalOf: (ticket: Ticket, column: string) => MoveRefusal | undefined
  notify: (text: string) => void
  move: (path: string, column: string) => Promise<boolean>
  /** Der Titel der Karte im Board, falls gezeichnet. */
  title: (path: string) => { focus(): void } | undefined
  /** Was gerade den Fokus hat (`document.activeElement`). */
  active: () => unknown
  /** Startet einen Timer und gibt zurück, wie er abgebrochen wird; ohne Angabe `cancelableTimer`. */
  setTimer?: (run: () => void, ms: number) => () => void
}

/**
 * Mit der Tastatur: Alt+←/→ auf dem Titel schiebt die Karte in die nächste erlaubte Spalte
 * (`keyMovePlan`); geht es nicht, sagt ein Hinweis am Board warum. Die Karte wandert in eine
 * andere Spalte und wird neu gebaut; der Fokus geht mit, sobald `columns` den neuen Stand zeigt.
 * Hat der Titel den Fokus noch, steht die Karte noch in der alten Spalte: weiter warten.
 */
export function useBoardKeyMove(columns: () => unknown, services: BoardKeyMoveServices) {
  const t = useMessages()
  const refocus = ref<string>()
  const setTimer = services.setTimer ?? cancelableTimer

  async function keyMove(event: KeyboardEvent, ticket: Ticket): Promise<void> {
    const direction = keyMoveDirection(event, services.host)
    const config = services.config()
    if (!direction || !config) return
    event.preventDefault()
    const plan = keyMovePlan(ticket, config, services.sunset(), direction, (column) =>
      services.refusalOf(ticket, column)
    )
    if (!('target' in plan)) {
      services.notify(moveRefusalText(plan.refusal, `#${ticket.number}`, t.value.workflow))
      return
    }
    refocus.value = ticket.path
    const moved = await services.move(ticket.path, plan.target)
    if (!moved) refocus.value = undefined
    else setTimer(() => refocus.value === ticket.path && (refocus.value = undefined), REFOCUS_MS)
  }

  watch(
    columns,
    () => {
      const path = refocus.value
      if (!path) return
      const title = services.title(path)
      if (title && services.active() !== title) {
        title.focus()
        refocus.value = undefined
      }
    },
    { flush: 'post' }
  )

  return { refocus, keyMove }
}
