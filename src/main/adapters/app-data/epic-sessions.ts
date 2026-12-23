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

import type { EpicSessionLinks } from '../../ports/cost-profile'
/** Liest bei jedem Aufruf neu: Mehrere Fenster schreiben in dieselbe Datei. `platform` vergleicht die Ordner. */
export function createEpicSessions(
  data: Pick<AppData, 'readChecked' | 'update'>,
  platform: PathPlatform
): EpicSessionLinks {
  return {
    of(environment) {
      const stored = data.readChecked(APP_FILES.epicSessions)
      // Nicht lesbar, kaputt oder von einer neueren Fassung: Für die Kosten zählt die Datei dann nicht.
      return stored.ok ? epicSessionsFrom(stored.value, environment, platform) : {}
    },
    link(environment, epic, sessionId) {
      try {
        let written = false
        data.update(APP_FILES.epicSessions, (current) => {
          written = true
          return withEpicSession(current, environment, epic, sessionId, platform)
        })
        return { kind: written ? 'saved' : 'failed' }
      } catch {
        // Nicht lesbar oder nicht schreibbar (`AppData.update` wirft): Die Session bleibt ohne Epic.
        return { kind: 'failed' }
      }
    }
  }
}
