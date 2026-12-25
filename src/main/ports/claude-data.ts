import type { ClaudeDefaults, Model } from '../../shared/new-session'
import type { LocatedSession, SessionMetadata } from './agent-session-data'

export type {
  DesktopArchive,
  Ending,
  LocatedSession,
  StartedSession,
  SubagentMeta,
  TranscriptChange,
  TranscriptIndex,
  TranscriptSummary
} from './agent-session-data'

export interface ClaudeData extends SessionMetadata, SessionPreferences {
  listSessions(): Promise<LocatedSession[]>
  /** Die Konten, deren Sessions in der letzten Liste fehlen (mehrere-konten/03). */
  unreadAccounts?(): readonly string[]
}

/** Einstellungen für den bestehenden interaktiven Startdialog. `account`: das Konto des Starts, ohne Angabe das erste. */
export interface SessionPreferences {
  /** Die Umgebungsvariablen, nach denen sich die Einstellungen richten. */
  readonly settingsVariables: readonly string[]
  /** Ob der Nutzer den Hinweis zu `bypassPermissions` in Claude Code bestätigt hat. */
  bypassDisclaimerAccepted(account?: string): boolean
  /**
   * Was ohne Schalter nach den Einstellungen von Claude Code gälte. `shell`: die
   * Werte von `settingsVariables`, so wie Claude Code sie bekommt. `chosenModel`:
   * die Wahl im Dialog, denn der Effort kann je Model verschieden sein.
   */
  claudeDefaults(
    startFolder: string,
    shell: Record<string, string | undefined>,
    chosenModel?: Model,
    account?: string
  ): Promise<ClaudeDefaults>
  /**
   * Blendet die Konfiguration von Claude Code für `startFolder` den Modus `auto`
   * aus (`disableAutoMode`)? Für den Autopiloten (always-on-agents/03, Q15).
   * `shell` wie bei `claudeDefaults`. Nur gelesen, nie geändert.
   */
  autoModeHidden(startFolder: string, shell: Record<string, string | undefined>, account?: string): Promise<boolean>
}
