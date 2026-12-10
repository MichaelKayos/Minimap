import type { HostInfo } from '../../../shared/host'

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

/** Je Anhängen ein Schlüssel, nicht die ID der Session: `turnKey` in `stores/terminals.ts` zählt die Versuche mit. */
interface AttachQueue {
  /** Die Session will anhängen. `start` läuft, sobald sie dran ist. */
  request(key: string, start: () => void): void
  /** Angehängt (erstes Stück Ausgabe), gescheitert oder weg: Der Platz wird frei. */
  release(key: string): void
  /** Die Reihenfolge hat sich geändert, etwa weil eine Session geöffnet wurde. */
  update(): void
  /** Wartet die Session noch? */
  waiting(key: string): boolean
}

/**
 * Hängt Sessions der Reihe nach an, höchstens `limit` zugleich, die
 * wichtigste zuerst (`rankOf`). Eine Session im Vollbild (Rang `[0]`) wartet
 * nie: Sie kommt sofort dran. Ohne `limit` kommt jede sofort dran.
 */
export function attachQueue(
  limit: number | undefined,
  rankOf: (key: string) => AttachRank,
  onWaitingChange: (key: string, waiting: boolean) => void = () => {}
): AttachQueue {
  const waiting = new Map<string, () => void>()
  const running = new Set<string>()

  function begin(key: string): void {
    const start = waiting.get(key)
    if (!start) return
    waiting.delete(key)
    running.add(key)
    onWaitingChange(key, false)
    start()
  }

  function next(): void {
    for (const key of [...waiting.keys()]) {
      if (rankOf(key)[0] === 0) begin(key)
    }
    while (waiting.size && (limit === undefined || running.size < limit)) {
      let best: string | undefined
      for (const key of waiting.keys()) {
        if (best === undefined || before(rankOf(key), rankOf(best))) best = key
      }
      begin(best!)
    }
  }

  return {
    request(key, start) {
      if (running.has(key) || waiting.has(key)) return
      waiting.set(key, start)
      onWaitingChange(key, true)
      next()
    },
    release(key) {
      if (waiting.delete(key)) onWaitingChange(key, false)
      if (running.delete(key)) next()
    },
    update: next,
    waiting: (key) => waiting.has(key)
  }
}
