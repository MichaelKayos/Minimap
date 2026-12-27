/**
 * Sessions an einem Epic (kosten/13): `userData/epic-sessions.json`, für alle
 * Umgebungen in einer Datei, je Umgebung und Epic-ID die Session-IDs. Nur
 * „Neue Session in diesem Epic“ schreibt hinein. Gelöschte Epics räumt
 * niemand aus der Datei: Wer liest, nimmt nur die Epics, die es gibt
 * (`knownEpicSessions`). Form und Regeln sind rein und stehen in
 * `src/shared/workflow/epic-sessions.ts`.
 */
import { epicSessionsFrom, withEpicSession } from '../../../shared/workflow/epic-sessions'
import type { PathPlatform } from '../../../shared/path-containment'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { writeFailure } from '../../ports/stored-content'

import type { EpicSessionLinks } from '../../ports/cost-profile'
/** Liest bei jedem Aufruf neu: Mehrere Fenster schreiben in dieselbe Datei. `platform` vergleicht die Ordner. */
export function createEpicSessions(data: Pick<AppData, 'read' | 'update'>, platform: PathPlatform): EpicSessionLinks {
  return {
    of(environment) {
      const stored = data.read(APP_FILES.epicSessions)
      // Nicht lesbar, kaputt oder von einer neueren Fassung: Für die Kosten zählt die Datei dann nicht.
      return stored.ok ? epicSessionsFrom(stored.value, environment, platform) : {}
    },
    link(environment, epic, sessionId) {
      const written = data.update(APP_FILES.epicSessions, (current) =>
        withEpicSession(current, environment, epic, sessionId, platform)
      )
      // Nicht lesbar oder nicht schreibbar: Die Session bleibt ohne Epic.
      return { kind: writeFailure(written) ? 'failed' : 'saved' }
    }
  }
}
