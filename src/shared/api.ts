import type { ClaudeCheckResult } from './claude-check'
import type { Environment, RecentEnvironment } from './environment'
import type { Session, SessionOverviews } from './session'

/** Was das Preload-Skript der Oberfläche unter `window.minimap` anbietet. */
export interface MinimapApi {
  checkClaude(): Promise<ClaudeCheckResult>
  /** Umgebung dieses Fensters. `null` im Fenster mit der Startseite. */
  windowEnvironment(): Promise<Environment | null>
  /** Die zuletzt geöffneten Umgebungen, neueste zuerst. */
  recentEnvironments(): Promise<RecentEnvironment[]>
  /** Meldet jede neue Liste. Gibt eine Funktion zum Abmelden zurück. */
  onRecentEnvironmentsChanged(listener: (environments: RecentEnvironment[]) => void): () => void
  /** Lässt einen Ordner wählen und öffnet ihn als Umgebung. */
  chooseEnvironment(): Promise<void>
  /** Öffnet die Umgebung oder holt ihr Fenster nach vorn. */
  openEnvironment(path: string): Promise<void>
  /** Die Sessions der Umgebung dieses Fensters, nach Startzeit, älteste zuerst. */
  sessions(): Promise<Session[]>
  /** Meldet jede neue Liste. Gibt eine Funktion zum Abmelden zurück. */
  onSessionsChanged(listener: (sessions: Session[]) => void): () => void
  /** Je eine Übersicht für die zuletzt geöffneten Umgebungen. */
  sessionOverviews(): Promise<SessionOverviews>
  /** Meldet jeden neuen Stand. Gibt eine Funktion zum Abmelden zurück. */
  onSessionOverviewsChanged(listener: (overviews: SessionOverviews) => void): () => void
}
