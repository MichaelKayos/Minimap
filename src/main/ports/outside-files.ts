import type { AbsolutePath } from '../../shared/brands'
import type { ImportDecision, ImportItem, ImportOptions, ImportResult } from '../../shared/outside-import'

/** Liest freigegebene Quellen. Nur vollständige Inventare liefern true. */
export interface OutsideFiles {
  scan(
    env: AbsolutePath,
    sources: string[],
    options: ImportOptions,
    signal: AbortSignal,
    emit: (items: ImportItem[]) => void,
    history?: { copied: ImportItem[]; previous: ImportItem[] }
  ): Promise<ImportResult<boolean>>
  plan(env: AbsolutePath, items: ImportItem[], decisions: ImportDecision[]): Promise<ImportResult<ImportItem[]>>
}
