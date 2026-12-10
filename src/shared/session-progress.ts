/** Tatsächliche Schritte der Session-Operationen im Hauptprozess. */
/** `worktree`: Minimap legt den Worktree an (worktree-management/04). */
export type StartPhase = 'worktree' | 'preparing' | 'launching' | 'discovering'
export type StopPhase = 'checking' | 'confirming' | 'disconnecting' | 'verifying' | 'stopping'

export type SessionProgress =
  | { kind: 'start'; requestId: number; phase: StartPhase }
  | { kind: 'stop'; requestId: number; sessionId: string; phase: StopPhase }
