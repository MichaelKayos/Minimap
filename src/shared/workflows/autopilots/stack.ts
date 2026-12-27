/**
 * Die Reihenfolge im Stapel eines Rechners (workflows/86): Fastlane, dann Priorität, dann wer am längsten wartet. Unter zwei
 * Fastlanes zählt nur, wer länger wartet (workflows/88). Rein, damit der Start eines Laufs, die Grenze des Rechners und die
 * Ansicht dieselbe Ordnung haben.
 */
import { isFastlane, priorityOf } from '../../pr-labels'

export interface StackRank {
  readonly fastlane: boolean
  /** Kleiner ist früher (`priorityOf`). */
  readonly priority: number
  /** Seit wann es wartet, in Millisekunden seit 1970. */
  readonly since: number
}

/** Der Rang aus den Labels von jetzt; was an keinem Pull Request hängt, hat keine. */
export const stackRank = (labels: readonly string[], since: number): StackRank => ({
  fastlane: isFastlane(labels),
  priority: priorityOf(labels),
  since
})

/** Negativ: `a` ist vor `b` dran. Gleiche behalten ihre Folge. */
export const byRank = (a: StackRank, b: StackRank): number =>
  Number(b.fastlane) - Number(a.fastlane) || (a.fastlane ? 0 : a.priority - b.priority) || a.since - b.since
