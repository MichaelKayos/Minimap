/** Vertrag für den Bereich Sessions. */
import * as v from 'valibot'
import type {
  ArchiveSessionResult,
  HistoryEntry,
  RenameSessionResult,
  ResumeSessionResult,
  Session,
  SessionMenuChoice,
  SessionMenuEntry,
  SessionOverviews,
  StopQuestion
} from '../session'
import type { SessionProgress } from '../session-progress'
import { event, message, none, request, type } from './define'
import { name, requestId, sessionId } from './values'

const menuEntries: v.GenericSchema<SessionMenuEntry[]> = v.pipe(v.array(
  v.object({
    action: v.picklist(['open', 'rename', 'resume', 'stop']),
    label: name,
    enabled: v.boolean()
  })
), v.maxLength(10))

export const sessions = {
  /** Die Sessions der Umgebung dieses Fensters, nach Startzeit, älteste zuerst. */
  list: request('sessions.list', { in: none, out: type<Session[]>() }),
  /** Jede neue Liste. */
  changed: event('sessions.changed', type<Session[]>()),
  /** Der Verlauf einer Session aus ihrem Transkript, für die Leseansicht. */
  history: request('sessions.history', { in: sessionId, out: type<HistoryEntry[]>() }),
  /** Je eine Übersicht für die zuletzt geöffneten Umgebungen. */
  overviews: request('sessions.overviews', { in: none, out: type<SessionOverviews>() }),
  /** Jeder neue Stand der Übersichten. */
  overviewsChanged: event('sessions.overviews-changed', type<SessionOverviews>()),
  /**
   * Setzt eine Session fort, die nirgends läuft. Bei `resumed` hängt dieses
   * Fenster sie danach an. Läuft sie schon im Hintergrund, ist das Ergebnis
   * ebenfalls `resumed`.
   */
  resume: request('sessions.resume', { in: sessionId, out: type<ResumeSessionResult>() }),
  /**
   * Beendet eine Session mit Ort *App* oder *Hintergrund*. Beim Status *läuft*
   * fragt die App vorher nach. Scheitert es, meldet sie das selbst. `true`: Die
   * Session läuft nicht mehr.
   */
  stop: request('sessions.stop', {
    in: v.object({ sessionId, title: name, requestId }),
    out: type<boolean>()
  }),
  /** Die Rückfrage vor dem Beenden, die dieses Fenster zeigen soll. */
  stopQuestion: event('sessions.stop-question', type<StopQuestion>()),
  /** Die Antwort darauf. `confirmed`: Beenden. */
  answerStop: message('sessions.answer-stop', { in: v.object({ requestId, confirmed: v.boolean() }) }),
  /** Wie weit ein Start oder ein Beenden dieses Fensters ist. */
  progress: event('sessions.progress', type<SessionProgress>()),
  /**
   * Gibt der Session einen neuen Namen: in ihrem Terminal in der App mit
   * `/rename`, oder, wenn sie nirgends läuft, über das Agent SDK.
   */
  rename: request('sessions.rename', {
    in: v.object({ sessionId, name }),
    out: type<RenameSessionResult>()
  }),
  /** Archiviert eine Session der Umgebung über das Agent SDK (Session-Baum, sessions/42). */
  archive: request('sessions.archive', { in: sessionId, out: type<ArchiveSessionResult>() }),
  /** Zeigt das Rechtsklick-Menü einer Kachel. */
  showMenu: message('sessions.show-menu', { in: v.object({ sessionId, entries: menuEntries }) }),
  /** Was im Rechtsklick-Menü gewählt wurde. */
  menuChosen: event('sessions.menu-chosen', type<SessionMenuChoice>())
}
