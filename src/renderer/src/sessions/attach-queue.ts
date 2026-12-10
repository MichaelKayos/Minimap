import { sessionIdFrom, type SessionId } from '../../../shared/brands'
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

/** Je Anhängen ein Schlüssel, nicht die ID der Session: `turnKey` zählt die Versuche mit. */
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

/** Wofür ein Terminal in der Warteschlange steht: Session und Versuch. Ein neu verbundenes Terminal ist ein anderes als das alte. */
export function turnKey(sessionId: SessionId, attempt: number): string {
  return `${sessionId}#${attempt}`
}

/** Wo die Sessions des Fensters gerade stehen: in Feldern, im Raster und davon sichtbar. */
export interface AttachPlaces {
  fields: readonly SessionId[]
  tileOrder: readonly SessionId[]
  visibleTiles: ReadonlySet<SessionId>
}

/** Die Felder zuerst, dann sichtbare Kacheln im Raster, dann der Rest. */
export function attachRankOf(key: string, { fields, tileOrder, visibleTiles }: AttachPlaces): AttachRank {
  // Die ID einmal am Rand aus dem Schlüssel lesen, danach nur noch nachschlagen.
  const id = sessionIdFrom(key.slice(0, key.lastIndexOf('#')))
  if (id !== undefined && fields.includes(id)) return [0]
  const index = id === undefined ? -1 : tileOrder.indexOf(id)
  const place = index < 0 ? tileOrder.length : index
  return id !== undefined && visibleTiles.has(id) ? [1, place] : [2, place]
}

/** Die Warteschlange eines Fensters, wie der Store der Terminals sie anbietet. */
interface AttachTurns {
  /** Das Terminal darf anhängen, sobald es dran ist. */
  attachTurn(key: string): Promise<void>
  /** Erstes Stück Ausgabe, gescheitert oder weg: Das nächste Terminal ist dran. */
  attachDone(key: string): void
  /** Wartet das Terminal dieses Versuchs der Session noch aufs Anhängen? */
  waitsForTurn(sessionId: SessionId, attempt: number): boolean
  /** Felder oder Raster haben sich geändert. */
  update(): void
}

/**
 * Hängt die Terminals eines Fensters nach `attachRankOf` an. `waiting` hält die
 * wartenden Schlüssel; der Store gibt eine reaktive Menge, damit Kacheln es zeigen.
 */
export function attachTurns(limit: number | undefined, places: () => AttachPlaces, waiting: Set<string>): AttachTurns {
  const queue = attachQueue(
    limit,
    (key) => attachRankOf(key, places()),
    (key, waits) => {
      if (waits) waiting.add(key)
      else waiting.delete(key)
    }
  )
  return {
    attachTurn: (key) => new Promise((start) => queue.request(key, start)),
    attachDone: (key) => queue.release(key),
    waitsForTurn: (sessionId, attempt) => waiting.has(turnKey(sessionId, attempt)),
    update: () => queue.update()
  }
}
