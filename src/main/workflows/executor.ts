import type { AbsolutePath } from '../../shared/brands'
import type { AccountHoldReason } from '../../shared/cli-calls/types'
import type { EngineCommand, EngineValues } from '../../shared/workflows/engine'
import type { WorkflowUsage } from '../../shared/workflows/effects'
import type { HoldReason, WorkflowRun } from '../../shared/workflows/journal'
import type { WorkflowNode } from '../../shared/workflows/model'
import type { WindowConnection } from '../ports/connection'
import type { Disposable } from '../ports/disposable'

/** Nur im Hauptprozess. Die Geheimnisse sind ausschließlich für den freigegebenen Aufruf bestimmt. */
export interface WorkflowExecution {
  takeWriter?: (() => Promise<Disposable | undefined>) | undefined
  callChild?: ((input: WorkflowExecution) => Promise<WorkflowOutcome>) | undefined
  stillAllowed?: (() => Promise<boolean>) | undefined
  /** Ob einem unbeaufsichtigten Schritt das Fenster fehlt. Zu fragen nur, solange sicher nichts gesendet ist (workflows/74). */
  windowGone?: (() => boolean) | undefined
  /** So lange war der Lauf seit diesem Zeitpunkt angehalten (workflows/84): Fristen verschieben sich darum. */
  haltedFor?: ((since: number) => number) | undefined
  environment: AbsolutePath
  cwd?: AbsolutePath | undefined
  run: WorkflowRun
  node: WorkflowNode
  command: EngineCommand
  secrets: ReadonlyMap<string, string>
  page?: WindowConnection | undefined
  questionId?: string | undefined
  signal?: AbortSignal | undefined
}

/** Warum ein Schritt anhält, bevor etwas geschah: Er lässt sich gefahrlos wiederholen. */
type BlockedBefore = 'window' | 'flag-locked' | 'workspace-trust' | 'branch-name' | 'event-text' | PullWorkspaceReason
/** Warum der Worktree des Pull Requests nicht zu haben ist (workflows/74). */
type PullWorkspaceReason = Extract<
  HoldReason,
  | 'worktree-changed'
  | 'branch-in-main'
  | 'linked-checkout'
  | 'worktree-missing'
  | 'git-config'
  | 'branch-behind'
  | 'branch-diverged'
  | 'branch-exists'
  | 'fetch-failed'
  | 'checkout-busy'
>

export type WorkflowOutcome =
  | { kind: 'complete'; outputs?: EngineValues }
  | { kind: 'ask'; questionId: string }
  | { kind: 'unknown' | 'timeout' }
  /** Ein Grund steht im Journal; der Fehlerpfad der Aufgabe gilt trotzdem. */
  | { kind: 'fail'; blockedBy?: 'unsupported-session' }
  | { kind: 'reject'; blockedBy?: BlockedBefore | AccountHoldReason | undefined }
  | { kind: 'revise'; targetId: string; safeToRepeat: true }

/** Abgewiesen, bevor etwas geschah. Fehlt nur das Fenster, wartet der Schritt darauf (`triggers/window-wait.ts`). */
export const refused = ({ windowGone }: Pick<WorkflowExecution, 'windowGone'>): WorkflowOutcome =>
  windowGone?.() ? { kind: 'reject', blockedBy: 'window' } : { kind: 'reject' }

/** Die Verfügbarkeit erteilt kein Recht. Nur die Ausführungssteuerung startet über policy.perform. */
export interface WorkflowExecutor {
  available(node: WorkflowNode): boolean
  execute(input: WorkflowExecution): Promise<{ value: WorkflowOutcome; measured?: WorkflowUsage }>
}

export type PrepareWorkspace = (
  input: Pick<WorkflowExecution, 'environment' | 'run' | 'node' | 'command' | 'stillAllowed' | 'signal'>
) => Promise<{ cwd: AbsolutePath } | { reason: 'unavailable' | 'changed' | 'denied' | PullWorkspaceReason }>
