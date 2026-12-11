/** Tatsächliche Schritte der Session-Operationen im Hauptprozess. */
import type { SessionId } from './brands'
/**
 * `worktree`: Minimap legt den Worktree an (worktree-management/04); `copying`
 * und `setup`: kopiert die Dateien nach `.worktreeinclude` und führt die Befehle
 * der Vorbereitung aus (worktree-management/06).
 */
export type StartPhase = 'worktree' | 'copying' | 'setup' | 'preparing' | 'launching' | 'discovering'
/**
 * Was beim Kopieren in einen neuen Worktree herauskam (worktree-management/25):
 * `nothing` – `.worktreeinclude` traf keine Datei und das Ticket musste nicht
 * mit; `notCopied` – die Datei des Tickets (relativ zur Umgebung) ließ sich
 * nicht kopieren, der Start geht trotzdem weiter.
 */
export type CopyNote = 'nothing' | { notCopied: string }
export type StopPhase = 'checking' | 'confirming' | 'disconnecting' | 'verifying' | 'stopping'

export type SessionProgress =
  | { kind: 'start'; requestId: number; phase: StartPhase }
  | { kind: 'stop'; requestId: number; sessionId: SessionId; phase: StopPhase }
  /** Ausgabe der Befehle, die einen neuen Worktree vorbereiten (worktree-management/06), in Stücken. */
  | { kind: 'output'; requestId: number; text: string }
  /** Was beim Kopieren herauskam (worktree-management/25). */
  | { kind: 'copy'; requestId: number; note: CopyNote }
