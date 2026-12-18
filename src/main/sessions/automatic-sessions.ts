/**
 * „automatisch“ (always-on-agents/06, Spec Q17): die IDs der Sessions, die der
 * Autopilot gestartet hat, in `userData/automatic-sessions.json`, für alle
 * Umgebungen in einer Datei. Höchstens `AUTOMATIC_KEPT`, die ältesten fallen
 * weg; gegen die Liste einer Umgebung wird nicht aufgeräumt, denn sie kennt die
 * Sessions der anderen nicht. Die Zuordnung ist rein und steht in
 * `src/shared/sessions/automatic.ts`.
 */
import type { SessionId } from '../../shared/brands'
import { automaticIdsFrom, rememberAutomatic } from '../../shared/sessions/automatic'
import { APP_FILES, type AppData } from '../ports/app-data'

/** So viele IDs bleiben gespeichert. */
const AUTOMATIC_KEPT = 500

interface AutomaticSessionsStore {
  /** Die gemerkten IDs, auch die, die sich noch nicht speichern ließen. */
  ids(): ReadonlySet<SessionId>
  /** Merkt die ID. `true`, wenn sie neu war; schreibt nur dann. */
  add(id: SessionId): boolean
}

/**
 * Gibt es die Datei nicht oder enthält sie kein JSON, beginnt der Speicher leer.
 * Ist sie nur gerade nicht lesbar (etwa während ein Virenscanner sie liest),
 * bleibt sie unberührt: Die ID gilt im Speicher schon als „automatisch“ und
 * belegt ihren Platz (Q8); geschrieben wird sie beim nächsten `add`, das die
 * Datei lesen kann. Ebenso nach einem gescheiterten Schreiben.
 */
export function createAutomaticSessionsStore(data: AppData, kept = AUTOMATIC_KEPT): AutomaticSessionsStore {
  let known: SessionId[] | undefined
  /** Noch nicht gespeichert, die ältesten zuerst. */
  let unsaved: SessionId[] = []

  function load(): SessionId[] | undefined {
    if (known) return known
    let stored: unknown
    try {
      stored = data.read(APP_FILES.automaticSessions)
    } catch {
      // Der Port wirft, wenn die Datei nicht lesbar ist (`AppData.read`): Nicht lesbar heißt nicht leer.
      return undefined
    }
    known = automaticIdsFrom(stored)
    return known
  }

  /** Schreibt die noch nicht gespeicherten IDs; wirft wie `AppData.update`, dann bleiben sie ungespeichert. */
  function save(current: SessionId[]): void {
    const next = unsaved.reduce((ids, id) => rememberAutomatic(ids, id, kept) ?? ids, current)
    if (next !== current) data.update(APP_FILES.automaticSessions, () => ({ ids: next }))
    known = next
    unsaved = []
  }

  return {
    ids: () => new Set([...(load() ?? []), ...unsaved]),
    add(id) {
      const current = load()
      if (current?.includes(id) || unsaved.includes(id)) {
        if (current && unsaved.length > 0) save(current)
        return false
      }
      unsaved = [...unsaved, id].slice(-kept)
      if (current) save(current)
      return true
    }
  }
}
