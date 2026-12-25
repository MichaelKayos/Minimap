/**
 * „Pull Requests zugleich“ (workflows/86): wie viele Pull Requests dieser Rechner höchstens beansprucht, über alle Umgebungen.
 * Was er schon hält, macht immer weiter; die Fastlane geht auch über die Grenze.
 *
 * - **Reservieren:** Zwischen der Frage und der Antwort von GitHub zählt ein Platz schon als vergeben. Sonst nähmen zwei
 *   Umgebungen im selben Augenblick denselben.
 * - **Reihenfolge:** Jede Umgebung arbeitet für sich. Darum merkt sich diese Stelle, wer fragt: Einen freien Platz bekommt
 *   nur, wer unter allen Wartenden weit genug vorn steht. Wer nicht mehr fragt, zählt nach `PATIENCE` nicht mehr.
 */
import { byRank, type StackRank } from '../../shared/workflows/autopilots/stack'

/** Vier Takte der Auslöser: So lange gilt eine Frage, auf die keine weitere folgt. */
const PATIENCE = 20_000

interface PlacesParts {
  limit(): number
  /** Was dieser Rechner hält und mitzählt; `undefined`, solange das noch nicht überall gelesen ist. */
  held(): ReadonlySet<string> | undefined
  now(): number
}

export function createPlaces({ limit, held, now }: PlacesParts) {
  const reserved = new Set<{ readonly key: string }>()
  const waiting = new Map<string, { readonly rank: StackRank; readonly at: number }>()

  /** Ob für diesen Pull Request jetzt Platz ist. */
  function ask(key: string, rank: StackRank): 'free' | 'full' | 'unread' {
    const own = held()
    const taken = new Set([...(own ?? []), ...[...reserved].map((one) => one.key)])
    if (taken.has(key)) return 'free'
    if (!own) return 'unread'
    for (const [other, { at }] of waiting) if (now() - at > PATIENCE || taken.has(other)) waiting.delete(other)
    waiting.set(key, { rank, at: now() })
    if (rank.fastlane) return 'free'
    const before = [...waiting].filter(([other, one]) => other !== key && byRank(one.rank, rank) < 0)
    return before.length < limit() - taken.size ? 'free' : 'full'
  }

  return {
    ask,
    /** Hält den Platz, bis der Aufrufer ihn zurückgibt: dann steht der Anspruch, oder es wurde keiner. */
    reserve(key: string): () => void {
      const place = { key }
      reserved.add(place)
      waiting.delete(key)
      return () => void reserved.delete(place)
    }
  }
}
