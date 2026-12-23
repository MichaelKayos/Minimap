import type { ResearchProfile } from '../ports/research-profile'
import type { PersonaDraft } from '../../shared/contract/personas'
export function localDraft(data: ResearchProfile, path: string, id: string, draft?: PersonaDraft | null) {
  const failed = { reason: 'failed' } as const
  const read = data.drafts()
  if ('reason' in read) return failed
  const entries = read.value.entries
  const index = entries.findIndex((e) => e.path === path && e.draft.profile.id === id)
  if (draft === undefined) return { draft: entries[index]?.draft ?? null }
  if (draft && draft.profile.id !== id) return failed
  if (index >= 0) entries.splice(index, 1)
  if (draft) entries.push({ path, draft })
  return read.save() === 'saved' ? { draft } : failed
}
