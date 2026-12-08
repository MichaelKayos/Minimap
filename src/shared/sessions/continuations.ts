/**
 * `/bg` und `←` führen eine Session unter einer neuen ID im Hintergrund weiter,
 * `/clear` unter einer neuen ID am selben Ort. Für den Nutzer bleibt es dieselbe
 * Session: Die alte ID zählt dann nicht mehr als eigene. Nach `/bg` nennt das
 * alte Transkript die neue ID, nach `/clear` das neue die alte.
 */
import type { SessionLocation } from '../session'

interface Continuations {
  /** Abgelöste Sessions. Sie stehen nirgends mehr für sich. */
  replaced: Set<string>
  /** Nach der ID der Session, wie sie früher hieß, die jüngste ID zuerst. */
  predecessors: Map<string, string[]>
}

/** Läuft die alte ID wieder, ist sie erneut eine eigene Session. */
function runs(location: SessionLocation | undefined): boolean {
  return location === 'app' || location === 'terminal' || location === 'background'
}

/**
 * `shown` sind die Sessions, die sich zeigen ließen. `neighbours` sind alle
 * mit einem Transkript in deren Projektordnern. Hat die neue ID Nachrichten,
 * lässt das Agent SDK die alte selbst weg. Als frühere ID zählt sie trotzdem.
 */
export function continuationsAmong(
  shown: string[],
  neighbours: string[],
  continuedIn: Map<string, string>,
  locationOf: (sessionId: string) => SessionLocation | undefined
): Continuations {
  const listed = new Set(shown)
  const known = new Set([...shown, ...neighbours])
  /** Nach der abgelösten ID ihre direkte Nachfolgerin. */
  const successors = new Map<string, string>()
  for (const sessionId of known) {
    const next = continuedIn.get(sessionId)
    // Ohne bekannte Nachfolgerin wäre die Unterhaltung nirgends mehr zu sehen.
    if (next && known.has(next) && !runs(locationOf(sessionId))) successors.set(sessionId, next)
  }

  const found: Continuations = { replaced: new Set(), predecessors: new Map() }
  /** Je Vorgängerin die Zahl der Schritte bis zur heutigen ID. */
  const chains = new Map<string, { sessionId: string; steps: number }[]>()
  for (const sessionId of successors.keys()) {
    const seen = new Set([sessionId])
    let current = sessionId
    let next = successors.get(current)
    while (next && !seen.has(next)) {
      seen.add(next)
      current = next
      next = successors.get(current)
    }
    // Im Kreis bliebe keine übrig. Dann bleiben alle. Ebenso, wenn sich die
    // heutige ID nicht zeigen lässt.
    if (next || !listed.has(current)) continue
    found.replaced.add(sessionId)
    const chain = chains.get(current) ?? []
    chains.set(current, [...chain, { sessionId, steps: seen.size - 1 }])
  }
  for (const [sessionId, chain] of chains) {
    const nearestFirst = chain.sort((a, b) => a.steps - b.steps)
    found.predecessors.set(
      sessionId,
      nearestFirst.map((entry) => entry.sessionId)
    )
  }
  return found
}

/** Was das Transkript einer ID über ihre Nachbarn sagt. */
interface TranscriptLinks {
  sessionId: string
  /** Nach `/bg`: die neue ID, wie das alte Transkript sie nennt. */
  continuedIn?: string | undefined
  /** Nach `/clear`: die alte ID, wie das neue Transkript sie nennt. */
  clearedFrom?: string | undefined
}

/** Nach der abgelösten ID ihre Nachfolgerin, aus `/bg` und `/clear` zusammen. */
export function continuedInFrom(links: readonly TranscriptLinks[]): Map<string, string> {
  const continuedIn = new Map<string, string>()
  /** Nach der ID vor `/clear` die danach. Das sagt erst das neue Transkript. */
  const cleared = new Map<string, string>()
  for (const { sessionId, continuedIn: next, clearedFrom: before } of links) {
    if (next) continuedIn.set(sessionId, next)
    // Nennen zwei dieselbe frühere ID, gilt fest die kleinere, nicht die erste.
    const known = before && cleared.get(before)
    if (before && (!known || sessionId < known)) cleared.set(before, sessionId)
  }
  // Was das alte Transkript selbst sagt, gilt vor dem Vermerk im neuen.
  for (const [before, after] of cleared) if (!continuedIn.has(before)) continuedIn.set(before, after)
  return continuedIn
}
