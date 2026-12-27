import type * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import type { TrustedHashes } from '../../shared/extension-api/trust'
import type { extensionTarget } from '../../shared/extension-tools/tools'

/** Der Entwicklungsordner, wenn es einen gibt; einen Modus gibt es seit erweiterungen/32 nicht mehr. */
export interface DevelopmentState {
  readonly folder?: AbsolutePath
}
export interface StoredGrant {
  environment: AbsolutePath
  target: v.InferOutput<typeof extensionTarget>
}
type Saved = { saved: true } | { reason: 'failed' }
export interface ExtensionProfile {
  trusted(root: AbsolutePath): TrustedHashes | undefined
  saveTrust(root: AbsolutePath, hashes: TrustedHashes | undefined): Saved
  development(): DevelopmentState
  saveDevelopment(value: DevelopmentState): Saved
  grants(): Record<string, StoredGrant>
  grant(key: string, value: StoredGrant): Saved
  settings(id: string): Record<string, unknown>
  setSetting(id: string, key: string, value: boolean | number | string): Saved
  loadData(id: string): { data: Record<string, unknown> } | { reason: 'unreadable' }
  saveData(id: string, data: Record<string, unknown>): Saved
}
