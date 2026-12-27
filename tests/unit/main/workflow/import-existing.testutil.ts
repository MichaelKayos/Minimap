import { readImportExisting } from '@src/main/workflow/import-existing'
import type { ImportExisting } from '@src/shared/workflow/import/plan-model'

/** Der Bestand für den Plan; ein Grund ist hier ein Fehler des Tests. */
export async function readExisting(...args: Parameters<typeof readImportExisting>): Promise<ImportExisting> {
  const existing = await readImportExisting(...args)
  if ('reason' in existing) throw new Error(existing.reason)
  return existing
}
