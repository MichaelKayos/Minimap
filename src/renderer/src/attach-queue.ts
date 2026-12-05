import type { HostInfo } from '../../shared/host'

/**
 * Wie viele Sessions zugleich anhängen. Unter Windows startet jedes Anhängen
 * einen Prozess und weckt eine ruhende Session; darum dort der Reihe nach,
 * zwei zugleich. Unter macOS unbegrenzt wie bisher.
 */
export function attachLimitFor(host: Pick<HostInfo, 'id'>): number | undefined {
  return host.id === 'win32' ? 2 : undefined
}

/**
 * Wie wichtig eine Session gerade ist, kleiner zuerst: `[0]` im Vollbild oder
 * in der geteilten Ansicht, `[1, i]` die i-te sichtbare Kachel im Raster,
 * `[2, i]` der Rest.
 */
export type AttachRank = readonly number[]

function before(a: AttachRank, b: AttachRank): boolean {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const left = a[i] ?? -1
    const right = b[i] ?? -1
    if (left !== right) return left < right
  }
  return false
}

export interface AttachQueue {
  /** Die Session will anhängen. `start` läuft, sobald sie dran ist. */
  request(sessionId: string, start: () => void): void
  /** Angehängt (erstes Stück Ausgabe), gescheitert oder weg: Der Platz wird frei. */
  release(sessionId: string): void
  /** Die Reihenfolge hat sich geändert, etwa weil eine Session geöffnet wurde. */
  update(): void
  /** Wartet die Session noch? */
  waiting(sessionId: string): boolean
}

/**
 * Hängt Sessions der Reihe nach an, höchstens `limit` zugleich, die
 * wichtigste zuerst (`rankOf`). Eine Session im Vollbild (Rang `[0]`) wartet
 * nie: Sie kommt sofort dran. Ohne `limit` kommt jede sofort dran.
 */
export function attachQueue(
  limit: number | undefined,
  rankOf: (sessionId: string) => AttachRank,
  onWaitingChange: (sessionId: string, waiting: boolean) => void = () => {}
): AttachQueue {
  const waiting = new Map<string, () => void>()
  const running = new Set<string>()

  function begin(sessionId: string): void {
    const start = waiting.get(sessionId)
    if (!start) return
    waiting.delete(sessionId)
    running.add(sessionId)
    onWaitingChange(sessionId, false)
    start()
  }

  function next(): void {
    for (const sessionId of [...waiting.keys()]) {
      if (rankOf(sessionId)[0] === 0) begin(sessionId)
    }
    while (waiting.size && (limit === undefined || running.size < limit)) {
      let best: string | undefined
      for (const sessionId of waiting.keys()) {
        if (best === undefined || before(rankOf(sessionId), rankOf(best))) best = sessionId
      }
      begin(best!)
    }
  }

  return {
    request(sessionId, start) {
      if (running.has(sessionId) || waiting.has(sessionId)) return
      waiting.set(sessionId, start)
      onWaitingChange(sessionId, true)
      next()
    },
    release(sessionId) {
      if (waiting.delete(sessionId)) onWaitingChange(sessionId, false)
      if (running.delete(sessionId)) next()
    },
    update: next,
    waiting: (sessionId) => waiting.has(sessionId)
  }
}
