/**
 * Die Checkpoints der Gäste im Rahmen (Ticket 09, architektur.md „Speicher und
 * Konflikte“): je Frage der zuletzt gemeldete Zustand des Gastes mit der
 * Fassung, die er zeigte. Nach einem Neustart steht er nur in der gespeicherten
 * Ansicht. Ein Checkpoint einer anderen Fassung gilt nicht.
 */
import { canonicalJson } from '../../shared/interactions/canonical-json'
import type { CheckpointView } from '../../shared/interactions/checkpoint'
import type { GuestCheckpoint, SavedGuestState } from '../../shared/interactions/guest-checkpoint'
import type { InteractionId } from '../../shared/interactions/ids'

export function createGuestStates(viewOf: (id: InteractionId) => CheckpointView | undefined) {
  const kept = new Map<InteractionId, GuestCheckpoint>()

  /** Der Checkpoint der Frage aus diesem Lauf, sonst aus dem Speicher. */
  const stored = (id: InteractionId): GuestCheckpoint | undefined => kept.get(id) ?? viewOf(id)?.guest

  return {
    /** Der Checkpoint dieser Fassung, für die gespeicherte Ansicht; `undefined` für eine andere. */
    checkpoint(id: InteractionId, version: number): GuestCheckpoint | undefined {
      const checkpoint = stored(id)
      return checkpoint?.version === version ? checkpoint : undefined
    },
    /** Der Zustand, den ein neuer Gast dieser Fassung zurückbekommt. */
    of(id: InteractionId, version: number): SavedGuestState | undefined {
      const checkpoint = stored(id)
      return checkpoint?.version === version ? checkpoint.state : undefined
    },
    /** Merkt den Zustand; `false`, wenn derselbe schon gilt (dann schreibt der Rahmen nicht neu). */
    keep(id: InteractionId, version: number, state: SavedGuestState): boolean {
      const before = stored(id)
      if (before?.version === version && canonicalJson(before.state) === canonicalJson(state)) return false
      kept.set(id, { version, state })
      return true
    },
    /** Eine neue Fassung: Der Checkpoint der alten gilt nicht mehr. */
    settle(id: InteractionId, version: number): void {
      if (kept.get(id)?.version !== version) kept.delete(id)
    }
  }
}
