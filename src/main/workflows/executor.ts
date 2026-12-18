import type { AbsolutePath } from '../../shared/brands'
import type { EngineCommand, EngineValues } from '../../shared/workflows/engine'
import type { WorkflowUsage } from '../../shared/workflows/effects'
import type { WorkflowRun } from '../../shared/workflows/journal'
import type { WorkflowNode } from '../../shared/workflows/model'
import type { WindowConnection } from '../ports/connection'
import type { Disposable } from '../ports/disposable'

/** Nur im Hauptprozess. Die Geheimnisse sind ausschließlich für den freigegebenen Aufruf bestimmt. */
export interface WorkflowExecution {
  takeWriter?: (() => Promise<Disposable | undefined>) | undefined
  callChild?: ((input: WorkflowExecution) => Promise<WorkflowOutcome>) | undefined
  stillAllowed?: (() => Promise<boolean>) | undefined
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

export type WorkflowOutcome =
  | { kind: 'complete'; outputs?: EngineValues }
  | { kind: 'ask'; questionId: string }
  | { kind: 'fail' | 'unknown' | 'timeout' }
  | { kind: 'reject'; blockedBy?: 'checkout-busy' }
  | { kind: 'revise'; targetId: string; safeToRepeat: true }

/** Die Verfügbarkeit erteilt kein Recht. Nur die Ausführungssteuerung startet über policy.perform. */
export interface WorkflowExecutor {
  available(node: WorkflowNode): boolean
  execute(input: WorkflowExecution): Promise<{ value: WorkflowOutcome; measured?: WorkflowUsage }>
}

export type PrepareWorkspace = (
  input: Pick<WorkflowExecution, 'environment' | 'run' | 'node' | 'command' | 'stillAllowed' | 'signal'>
) => Promise<{ cwd: AbsolutePath } | { reason: 'unavailable' | 'changed' | 'denied' }>
