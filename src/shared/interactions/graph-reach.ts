/**
 * Erreichbarkeit in einem gerichteten Graphen (agent-driven-interactions/58, komponenten.md „impact“): eine
 * Breitensuche von einem Ausgangspunkt entlang der Kanten. Jede ID kommt einmal vor, mit der kürzesten Distanz in
 * Schritten; Kreise und Schleifen beenden die Suche nicht vorzeitig und verlängern sie nicht. Die Kanten sind
 * schlicht `from → to`, damit dieselbe Rechnung für Abhängigkeiten (`uses`) wie für Verbindungen eines C4-Modells
 * gilt. Erreichbarkeit ist nur eine mögliche Auswirkung, kein Befund.
 */

/** Eine gerichtete Kante. */
export interface GraphEdge {
  from: string
  to: string
}

/** Eine erreichte ID mit der kürzesten Distanz ab dem Ausgangspunkt (der Ausgangspunkt selbst mit 0). */
export interface Reached {
  id: string
  distance: number
}

/**
 * Alle von `start` aus erreichbaren IDs in der Reihenfolge der Breitensuche: zuerst der Ausgangspunkt, dann nach
 * Distanz, gleiche Distanz in der Reihenfolge der Kanten.
 */
export function reachFrom(start: string, edges: readonly GraphEdge[]): Reached[] {
  const found = new Map<string, number>([[start, 0]])
  const queue = [start]
  for (let head = 0; head < queue.length; head++) {
    const id = queue[head]!
    const distance = (found.get(id) ?? 0) + 1
    for (const edge of edges)
      if (edge.from === id && !found.has(edge.to)) {
        found.set(edge.to, distance)
        queue.push(edge.to)
      }
  }
  return queue.map((id) => ({ id, distance: found.get(id) ?? 0 }))
}
