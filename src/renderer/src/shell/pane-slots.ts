/**
 * Wem der Slot eines Feldes gerade gehört (app-rahmen/37). Vorschau und Canvas
 * melden dem Hauptprozess je Feld, was sie zeigen, und ohne Pfad, dass sie
 * gehen; dann endet dort der Wächter des Slots. Rückt ein Feld an einen anderen
 * Platz, entsteht seine Ansicht neu, mit derselben Feld-ID. Ob die alte zuerst
 * geht oder die neue zuerst kommt: Nur wer den Slot zuletzt genommen hat, gibt
 * ihn frei. So beendet die alte Ansicht nie den Wächter der neuen.
 */
import type { PaneId } from '../../../shared/pane'

interface SlotOwners {
  /** `owner` zeigt ab jetzt etwas im Slot des Feldes. */
  claim(pane: PaneId, owner: object): void
  /** `owner` geht. `true`: Er hielt den Slot noch, der Hauptprozess soll ihn räumen. */
  release(pane: PaneId, owner: object): boolean
}

export function slotOwners(): SlotOwners {
  const owners = new Map<PaneId, object>()
  return {
    claim(pane, owner) {
      owners.set(pane, owner)
    },
    release(pane, owner) {
      if (owners.get(pane) !== owner) return false
      owners.delete(pane)
      return true
    }
  }
}

/** Die Slots der Vorschau (`preview.show`). */
export const previewSlots = slotOwners()

/** Die Slots der Canvas (`canvas.show`). */
export const canvasSlots = slotOwners()
