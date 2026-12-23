import type { report } from '../../shared/import-report'
import type { AbsolutePath } from '../../shared/brands'
import type { ImportResult, ImportRun, ImportProfile, ImportState } from '../../shared/outside-import'

type Reply = Promise<ImportResult<boolean>>

export interface ImportStore {
  progress(env: AbsolutePath, id: string): ReturnType<typeof report> | null
  state(env: AbsolutePath): Promise<ImportResult<ImportState>>
  saveProfile(env: AbsolutePath, profile: ImportProfile): Reply
  removeProfile(env: AbsolutePath, id: string): Reply
  setBudget(env: AbsolutePath, bytes: number): Reply
  execute(env: AbsolutePath, run: ImportRun, signal: AbortSignal): Reply
  resume(env: AbsolutePath, id: string, signal: AbortSignal): Reply
  undo(env: AbsolutePath, id: string): Reply
  dispose(): void
}
