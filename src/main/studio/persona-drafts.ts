import { readArchive } from './persona-archive'
import { isDeepStrictEqual } from 'node:util'
import * as v from 'valibot'
import { APP_FILES, type AppData } from '../ports/app-data'
import { personaDraft, type PersonaDraft } from '../../shared/contract/personas'
const archive = v.strictObject({ entries: v.array(v.strictObject({ path: v.string(), draft: personaDraft })) })
export function localDraft(data: AppData, path: string, id: string, draft?: PersonaDraft | null) {
  const file = APP_FILES.personaDrafts
  const failed = { reason: 'failed' } as const
  const read = readArchive(data, file, archive)
  if (!read) return failed
  const entries = read.archive.entries
  const index = entries.findIndex((e) => e.path === path && e.draft.profile.id === id)
  if (draft === undefined) return { draft: entries[index]?.draft ?? null }
  if (draft && draft.profile.id !== id) return failed
  if (index >= 0) entries.splice(index, 1)
  if (draft) entries.push({ path, draft })
  return write(data, read.before, entries, draft)
}
function write(
  data: AppData,
  before: unknown,
  entries: v.InferOutput<typeof archive>['entries'],
  draft: PersonaDraft | null
) {
  const file = APP_FILES.personaDrafts
  const failed = { reason: 'failed' } as const
  try {
    let saved = false
    data.update(
      file,
      (current) => {
        if (!isDeepStrictEqual(current, before)) return undefined
        saved = true
        return { entries }
      },
      { onCorrupt: 'preserve' }
    )
    if (saved) return { draft }
  } catch {
    return failed
  }
  return failed
}
