import type { AgentProviderId } from '../../shared/agent-provider'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { HistoryEntry, HostApp, Origin } from '../../shared/session'
import type { AttachId } from '../../shared/sessions/provider-io'

/** Eine Session, deren Arbeitsordner bekannt ist. */
export interface LocatedSession {
  sessionId: SessionId
  providerId?: AgentProviderId | undefined
  /** Der Arbeitsordner als voller Pfad, markiert im Adapter (architecture/103). */
  cwd: AbsolutePath
  /** Titel oder Anfang der ersten Nachricht; leer, wenn nichts bekannt ist. */
  summary: string
  /** Millisekunden seit 1970. */
  lastModified: number
  createdAt?: number | undefined
  archived?: boolean | undefined
}

export interface TranscriptSummary {
  model?: string | undefined
  /** Aus dem `entrypoint` der jüngsten Zeile, die ihn nennt. */
  origin?: Origin | undefined
  lastMessage?: string | undefined
  /** Wann zuletzt jemand sprach, Mensch oder Agent, in Millisekunden seit 1970; eigene Vermerke des Anbieters zählen nicht. */
  lastMessageAt?: number | undefined
  /** Die letzten Nachrichten, die älteste zuerst. */
  recentMessages?: string[] | undefined
  /** Die ID, unter der die Unterhaltung weiterläuft. Danach sprach hier niemand mehr. */
  continuedIn?: SessionId | undefined
  /** Die Session lief im Hintergrund (`claude --bg`). */
  background?: boolean | undefined
  /** Der letzte Zug endete mit einem Abbruch durch den Nutzer (Esc), N11. */
  lastTurnInterrupted?: true | undefined
}

export interface SubagentMeta {
  /** Eine Zeile. Der Text stammt vom Model und ist nicht vertrauenswürdig. */
  name: string
  /** Die Datei selbst sagt, dass er zu Ende ist. */
  ended: boolean
}

/** Das Letzte, was ein Eltern-Transkript über einen Subagent sagt. */
export interface Ending {
  /** Zeitpunkt in Millisekunden seit 1970. */
  at: number
  ended: boolean
}

/** Ein Subagent, wie die Dateien ihn beschreiben. Ob er läuft, zeigt erst die Session. */
interface FoundSubagent {
  id: string
  meta: SubagentMeta
  /** Die Gegenprobe aus dem Eltern-Transkript. Fehlt, wenn sie nicht nötig ist. */
  ending?: Ending | undefined
}

/** Ein Start mit `claude --bg`, wie ihn das Transkript der startenden Session zeigt. */
export interface StartedSession {
  /** Die ersten acht Hex-Ziffern der ID der gestarteten Session. */
  attachId: string
  /** Zeitpunkt des Aufrufs, in Millisekunden seit 1970. */
  commandAt?: number | undefined
  /** Zeitpunkt der Antwort. */
  resultAt?: number | undefined
}

export interface TranscriptChange {
  sessionId: SessionId
  kind: 'append' | 'metadata' | 'removed' | 'archive' | 'subagents' | 'ambiguous'
}

/**
 * Ein gelesener Verlauf, oder warum es keinen gibt. `denied`: Der Aufrufer darf ihn nicht lesen. `missing`: Die Session
 * hat kein eindeutiges Transkript. `unreadable`: Die Datei lässt sich nicht lesen. `changed`: Sie wuchs oder wurde
 * ersetzt, während gelesen wurde; ein neuer Versuch kann gelingen.
 */
export type HistoryRead = { value: HistoryEntry[] } | { reason: 'denied' | 'missing' | 'unreadable' | 'changed' }

export interface TranscriptIndex {
  /** Frische Gegenprobe: Für den Zugang genügt die Einzelabfrage des SDK. */
  canReadSingle(sessionId: SessionId): Promise<boolean>
  /**
   * Was das Transkript über eine Session sagt. Ohne Transkript fehlt alles.
   * `fresh`: am Zwischenspeicher vorbei, auch bevor der Wächter eine Änderung meldet.
   */
  summaryOf(sessionId: SessionId, options?: { fresh?: boolean }): Promise<TranscriptSummary>
  /** Änderungszeit aus dem Wächter, auch zwischen zwei Abfragen des Agent SDK. */
  modifiedAt(sessionId: SessionId): number | undefined
  /**
   * Die Subagents einer Session, die ältesten zuerst. `ids` sind ihre heutige und
   * ihre früheren IDs: Nach `/bg` bleiben die Dateien unter der alten.
   * `undefined`, wenn es zu keiner ein Transkript gibt.
   */
  subagentsOf(ids: SessionId[]): Promise<FoundSubagent[] | undefined>
  /**
   * Die Sessions, die diese Session mit `claude --bg` gestartet hat. `ids` wie bei
   * `subagentsOf`. Liest ein Transkript nur von der Stelle an, die neu ist.
   */
  startedSessionsOf(ids: SessionId[]): Promise<StartedSession[]>
  /**
   * Die Session, aus der diese gestartet wurde, wie Claude Code es in der ersten
   * Zeile des Transkripts vermerkt (etwa bei `start_session` der Desktop-App).
   * `ids` wie bei `subagentsOf`. Kann eine Session eines anderen Ordners sein.
   */
  launchedFrom(ids: SessionId[]): Promise<SessionId | undefined>
  /**
   * Die ID, unter der die Session vor `/clear` lief, wie die erste Zeile ihres
   * Transkripts sie nennt. Für den Nutzer bleibt es dieselbe Session.
   */
  clearedFrom(sessionId: SessionId): Promise<SessionId | undefined>
  /** Alle Sessions mit einem Transkript im selben Projektordner wie eine dieser. */
  neighboursOf(sessionIds: SessionId[]): SessionId[]
  /** Der ganze Verlauf für die Leseansicht. `authorize` entscheidet unmittelbar vor dem Lesen, ob es geschehen darf. */
  historyOf(sessionId: SessionId, authorize?: () => Promise<boolean>): Promise<HistoryRead>
  /**
   * Die kurze ID des Jobs von `claude --bg`, den das Transkript am Anfang nennt.
   * Fehlt bei Sessions außerhalb eines Jobs und in der ersten Runde eines Jobs,
   * deren ID mit der kurzen ID beginnt.
   */
  jobOf(sessionId: SessionId): Promise<string | undefined>
  /** Beendet das Beobachten. Die App beobachtet, solange sie läuft; Tests beenden es. */
  close(): void
}

export interface DesktopArchive {
  isArchived(sessionId: SessionId): boolean
  /** Beendet das Beobachten, wie bei `TranscriptIndex`. */
  close(): void
}

export interface SessionMetadata {
  /** Einzelner Eintrag der Session-Liste, wenn er sich schon lesen lässt. */
  getSessionInfo(sessionId: SessionId): Promise<LocatedSession | undefined>
  /** Schreibt den Titel einer Session. `dir` ist ihr Arbeitsordner. */
  renameSession(sessionId: SessionId, title: string, dir: string): Promise<void>
  /** Archiviert eine Session wie die Desktop-App. `dir` ist ihr Arbeitsordner. */
  archiveSession(sessionId: SessionId, dir: string): Promise<void>
  /**
   * Beobachtet die Transkripte. Das Promise ist erfüllt, sobald die vorhandenen
   * Dateien erfasst sind. Danach meldet `changed` jede Änderung.
   */
  watchTranscripts(changed: (change?: TranscriptChange) => void): Promise<TranscriptIndex>
  /**
   * Beobachtet die Datensätze der Jobs von `claude --bg`: `changed` meldet jede
   * Änderung, ohne etwas zu lesen. Ein Ausfall des Wächters meldet nichts.
   */
  watchJobs(changed: () => void): Promise<{ close(): void }>
  /** Beobachtet, was die Desktop-App als archiviert führt. */
  watchDesktopArchive(changed: () => void): Promise<DesktopArchive>
  /**
   * Aus welcher App ein laufender Prozess einer Session kommt. `null`: ein
   * anderer Ursprung, etwa ein Terminal. `undefined`: Es ließ sich nicht lesen.
   */
  readHostApp(pid: number, sessionId: SessionId): Promise<HostApp | null | undefined>
  /**
   * Die volle ID einer eben mit `claude --bg` gestarteten Session aus ihrem Job,
   * wie ihn die Windows-CLI ablegt. Nur, wenn der Job zu `cwd` passt, nach
   * `launchedAt` entstand und läuft. Sonst `undefined`: Dann gilt `claude agents`.
   */
  startedSessionId(attachId: AttachId, cwd: string, launchedAt: number): Promise<SessionId | undefined>
  /** Die kurze ID einer laufenden Session aus ihrem Job, solange `claude agents` sie noch nicht nennt. */
  liveJobAttachId(sessionId: SessionId): Promise<AttachId | undefined>
}
