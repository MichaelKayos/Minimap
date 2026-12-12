import type { SessionId } from '../../shared/brands'
import type { ClaudeData, LocatedSession, TranscriptChange } from '../ports/claude-data'

type Inventory = Pick<ClaudeData, 'listSessions' | 'getSessionInfo'>
type Changes = Map<SessionId, 'read' | 'removed'>

/** Der Abgleich fängt verpasste Ereignisse des Wächters auf, auch bei ruhender Liste. */
const RECONCILE_MS = 45_000

/** Mehrere Transkripte mit derselben ID kann nur die vollständige Abfrage auflösen. */
function ambiguous(all: LocatedSession[], changes: Changes): boolean {
  const seen = new Set<SessionId>()
  for (const { sessionId } of all) {
    if (!changes.has(sessionId)) continue
    if (seen.has(sessionId)) return true
    seen.add(sessionId)
  }
  return false
}

/** Auch wenn ein ganzer Projektordner dazukommt, suchen nur wenige Aufrufe gleichzeitig. */
const PARALLEL = 8

async function update(data: Inventory, all: LocatedSession[], changes: Changes): Promise<LocatedSession[]> {
  const ids = [...changes.keys()].filter((id) => changes.get(id) === 'read')
  const replacements = new Map<SessionId, LocatedSession>()
  for (let at = 0; at < ids.length; at += PARALLEL) {
    const group = ids.slice(at, at + PARALLEL)
    const found = await Promise.all(group.map((id) => data.getSessionInfo(id)))
    // Noch keine Zusammenfassung oder Sidechain: Bis zum Abgleich gilt der alte Eintrag.
    for (const info of found) if (info) replacements.set(info.sessionId, info)
  }
  const next = all
    .filter(({ sessionId }) => changes.get(sessionId) !== 'removed')
    .map((entry) => {
      const replacement = replacements.get(entry.sessionId)
      replacements.delete(entry.sessionId)
      return replacement ?? entry
    })
  // Wie im SDK bei gleicher Änderungszeit nach absteigender ID.
  return [...next, ...replacements.values()].sort(
    (a, b) => b.lastModified - a.lastModified || b.sessionId.localeCompare(a.sessionId)
  )
}

/**
 * Ein Inventar für alle Fenster. Pro Lesen wird ein Stapel entnommen, neue
 * Ereignisse bleiben für das nächste liegen. Nur ein ausdrücklich verworfener
 * Stand darf auch nach dem Ende des Lesens nicht mehr als Grundlage dienen.
 */
export function cacheSessionList(data: Inventory, schedulePush: () => void) {
  let generation = 0
  let cached: LocatedSession[] | undefined
  let listedAt = -Infinity
  let changes: Changes = new Map()
  let pending: { generation: number; full: boolean; result: Promise<LocatedSession[]> } | undefined
  let timer: NodeJS.Timeout | undefined
  let closed = false

  function invalidate(): void {
    generation++
    cached = undefined
    changes.clear()
  }

  function changed({ sessionId, kind }: TranscriptChange): void {
    if (kind === 'subagents') return
    if (kind === 'ambiguous') return invalidate()
    // Beim Löschen des Projektordners kann auch die Archiv-Marke zuletzt verschwinden.
    if (kind === 'archive' && changes.get(sessionId) === 'removed') return
    changes.set(sessionId, kind === 'removed' ? 'removed' : 'read')
  }

  async function loadFull(): Promise<LocatedSession[]> {
    clearTimeout(timer)
    try {
      const all = await data.listSessions()
      listedAt = performance.now()
      return all
    } finally {
      // Auch wenn gerade eine Einzelabfrage läuft, bleibt der Abgleich fällig.
      if (!closed) {
        timer = setTimeout(() => {
          invalidate()
          schedulePush()
        }, RECONCILE_MS)
      }
    }
  }

  function read(): Promise<LocatedSession[]> {
    if (pending) {
      if (pending.generation !== generation || changes.size) return pending.result.then(read, read)
      return pending.result
    }

    const before = performance.now() - listedAt < RECONCILE_MS ? cached : undefined
    if (before && !changes.size) return Promise.resolve(before)
    const batch = changes
    changes = new Map()
    const current = generation
    const partial = before && !ambiguous(before, batch) ? before : undefined
    const result = (partial ? update(data, partial, batch) : loadFull())
      .then(
        (all) => {
          if (current === generation) cached = all
          return all
        },
        (error: unknown) => {
          // Ein fehlgeschlagener Stapel darf nicht als gelesen gelten.
          invalidate()
          throw error
        }
      )
      .finally(() => {
        pending = undefined
      })
    pending = { generation: current, full: !partial, result }
    return result
  }

  function fresh(): Promise<LocatedSession[]> {
    invalidate()
    return read()
  }

  return {
    read,
    changed,
    invalidate,
    fresh,
    /** Eine Einzelabfrage macht den letzten vollständigen Stand nicht jünger. */
    forAccess(maxAge: number): Promise<LocatedSession[]> {
      if (pending?.full || performance.now() - listedAt < maxAge) return read()
      return fresh()
    },
    close(): void {
      closed = true
      clearTimeout(timer)
    }
  }
}
