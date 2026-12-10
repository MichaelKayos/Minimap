/** Tatsächliche Schritte der Session-Operationen im Hauptprozess. */
import type { SessionId } from './brands'
export type StartPhase = 'preparing' | 'launching' | 'discovering'
export type StopPhase = 'checking' | 'confirming' | 'disconnecting' | 'verifying' | 'stopping'

export type SessionProgress =
  | { kind: 'start'; requestId: number; phase: StartPhase }
  | { kind: 'stop'; requestId: number; sessionId: SessionId; phase: StopPhase }
