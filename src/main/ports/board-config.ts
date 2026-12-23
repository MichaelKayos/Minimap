import type { AbsolutePath } from '../../shared/brands'
import type { WorkflowConfig } from '../../shared/workflow/model'

type Failure = { reason: 'io' | 'unsupported-version' }

export interface BoardConfig {
  read(root: AbsolutePath, defaults: WorkflowConfig): { value: WorkflowConfig } | Failure
  save(root: AbsolutePath, config: WorkflowConfig): Failure | undefined
  /** Nur zum Übertragen unbekannter Schlüssel in die gemeinsame Konfiguration. */
  exportEntry(root: AbsolutePath): { value: Record<string, unknown> | undefined } | Failure
}
