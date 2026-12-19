/**
 * Sessions an einem Epic (kosten/13): `userData/epic-sessions.json`, für alle
 * Umgebungen in einer Datei, je Umgebung und Epic-ID die Session-IDs. Nur
 * „Neue Session in diesem Epic“ schreibt hinein. Gelöschte Epics räumt
 * niemand aus der Datei: Wer liest, nimmt nur die Epics, die es gibt
 * (`knownEpicSessions`). Form und Regeln sind rein und stehen in
 * `src/shared/workflow/epic-sessions.ts`.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { epicSessionsFrom, withEpicSession, type EpicSessions } from '../../shared/workflow/epic-sessions'
import { APP_FILES, type AppData } from '../ports/app-data'

interface EpicSessionLinks {
  /** Je Epic die verknüpften Sessions der Umgebung; ohne lesbare Datei keine. Auch gelöschte Epics stehen darin. */
  of(environment: AbsolutePath): EpicSessions
  /** Verknüpft die Session mit dem Epic; schon verknüpft gilt als gespeichert. */
  link(environment: AbsolutePath, epic: string, sessionId: SessionId): { kind: 'saved' | 'failed' }
}

/** Liest bei jedem Aufruf neu: Mehrere Fenster schreiben in dieselbe Datei. */
export function createEpicSessions(data: Pick<AppData, 'readChecked' | 'update'>): EpicSessionLinks {
  return {
    of(environment) {
      const stored = data.readChecked(APP_FILES.epicSessions)
      // Nicht lesbar, kaputt oder von einer neueren Fassung: Für die Kosten zählt die Datei dann nicht.
      return stored.ok ? epicSessionsFrom(stored.value, environment) : {}
    },
    link(environment, epic, sessionId) {
      try {
        data.update(APP_FILES.epicSessions, (current) => withEpicSession(current, environment, epic, sessionId))
        return { kind: 'saved' }
      } catch {
        // Nicht lesbar oder nicht schreibbar (`AppData.update` wirft): Die Session bleibt ohne Epic.
        return { kind: 'failed' }
      }
    }
  }
}
