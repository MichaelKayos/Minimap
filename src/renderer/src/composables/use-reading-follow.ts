/**
 * Lesende Felder folgen ihrer Session, für den Store der Terminals
 * (oberflaechen-architektur/03): auf die neue ID, etwa nach `/clear`, ins
 * Terminal, sobald sie im Hintergrund läuft, und aus dem Feld, wenn sie verschwand.
 */
import type { SessionId } from '../../../shared/brands'
import type { PaneId } from '../../../shared/pane'
import { runsInBackground, type Session } from '../../../shared/session'
import { readingOf } from '../frame/content-queries'
import type { Content } from '../frame/layout'
import { useViewStore } from '../stores/view'
import { useViewPanesStore } from '../stores/view-panes'

/** Was das Folgen vom Store der Terminals braucht. */
interface ReadingFollowDeps {
  /** Die Session bekommt ihr Terminal. */
  add: (sessionId: SessionId) => void
  /** Das Feld zeigt `content`, ohne zu fragen. */
  replaceIn: (pane: PaneId, content: Content) => void
  /** Das einzige Feld geht; der Hauptbereich führt zurück. */
  leave: () => void
  /** Die Session wird gerade fortgesetzt, oder ihr Fortsetzen scheiterte: Dann entscheidet `resume`. */
  heldByResume: (sessionId: SessionId) => boolean
}

export function useReadingFollow({ add, replaceIn, leave, heldByResume }: ReadingFollowDeps) {
  const view = useViewStore()
  const viewPanes = useViewPanesStore()

  /** Gleicht jedes lesende Feld mit der neuen Liste ab; `previous` ist die davor. */
  function followReadings(sessions: Session[], previous: Session[]): void {
    for (const pane of view.panes) {
      const reading = readingOf(pane.content)
      if (reading) followReading(pane.id, reading, sessions, previous)
    }
  }

  /**
   * Hält die Leseansicht eines Feldes bei ihrer Session. Läuft diese jetzt im
   * Hintergrund, etwa nach `/bg`, kommt ihr Terminal ins Feld. `/bg` gibt
   * ihr dabei eine neue ID.
   */
  function followReading(pane: PaneId, reading: SessionId, sessions: Session[], previous: Session[]): void {
    const renamed = sessions.find(({ replaces }) => replaces?.includes(reading))
    const session = renamed ?? sessions.find(({ id }) => id === reading)
    if (!session) return leaveGone(pane, reading, sessions, previous)
    if (session.archived && viewPanes.keepMissing([pane])) return
    // Beim Fortsetzen entscheidet `resume`. Seine Meldung bleibt stehen.
    if (!renamed && heldByResume(reading)) return
    moveReading(pane, session, !!renamed)
  }

  /**
   * Die Leseansicht des Feldes zeigt jetzt `session`: als Terminal, wenn sie
   * läuft, sonst unter ihrer neuen ID. *App* heißt hier: Sie war angehängt,
   * bevor ihre alte ID wegfiel, oder ein anderes Fenster war schneller. Dann
   * führt `show` dorthin.
   */
  function moveReading(pane: PaneId, session: Session, renamed: boolean): void {
    if (session.kind === 'native') return
    const running = runsInBackground(session.location)
    if (!running && !renamed) return
    if (running) add(session.id)
    replaceIn(pane, { kind: 'session', id: session.id, reading: !running })
  }

  /**
   * Die Session der Leseansicht ist aus der Liste verschwunden: Endet eine
   * übernommene ohne neuen Turn, gilt wieder ihre frühere ID. Eine Session ganz
   * ohne Nachricht hinterlässt nichts.
   */
  function leaveGone(pane: PaneId, sessionId: SessionId, sessions: Session[], previous: Session[]): void {
    const gone = previous.find(({ id }) => id === sessionId)
    // Ohne Eintrag davor ist sie nur noch nicht angekommen.
    if (!gone) return
    const earlier = sessions.find(({ id }) => gone.replaces?.includes(id))
    if (earlier) replaceIn(pane, { kind: 'session', id: earlier.id, reading: true })
    else if (!viewPanes.keepMissing([pane])) {
      if (view.isSplit) void view.navigate({ type: 'close', pane }, { ask: false })
      else leave()
    }
  }

  return { followReadings }
}
