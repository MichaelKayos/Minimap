import { readArchive } from './persona-archive'
import * as v from 'valibot'
import { personaEvidence, personaProfile, type PersonaEvidence, type PersonaSave } from '../../shared/contract/personas'
import type { AbsolutePath } from '../../shared/brands'
import { APP_FILES, type AppData } from '../ports/app-data'
import { accessResearchPool } from './research-pool'

const id = personaProfile.entries.id
const archive = v.strictObject({
  entries: v.array(
    v.strictObject({
      path: v.string(),
      persona: id,
      revision: id,
      evidence: personaEvidence
    })
  )
})
const file = APP_FILES.personaEvidence
const failed = { reason: 'failed' } as const
export function readEvidence(data: AppData, path: AbsolutePath, persona: string) {
  const read = readArchive(data, file, archive)
  if (!read) return failed
  const versions: Record<string, PersonaEvidence> = {}
  for (const row of read.archive.entries) {
    if (row.path === path && row.persona === persona) versions[row.revision] = row.evidence
  }
  return { versions }
}
export function validSources(data: AppData, path: AbsolutePath, persona: string, evidence: PersonaEvidence) {
  const ids = Object.keys(evidence.links)
  if (!ids.length) return true
  const pool = accessResearchPool(data, path)
  if ('reason' in pool) return false
  const assigned = new Set(pool.notes.filter((n) => n.personaIds?.includes(persona)).map((n) => n.id))
  return ids.every((key) => assigned.has(key))
}

// Erst die tatsächlich geschriebene Fassung liefert die lokale Zielkennung.
export function bindEvidence(
  data: AppData,
  path: AbsolutePath,
  result: PersonaSave,
  evidence?: PersonaEvidence
): PersonaSave {
  if (!evidence || 'reason' in result) return result
  const revision = result.history?.at(-1)?.id
  if (!revision) return { ...result, evidenceLost: true }
  let saved = false
  try {
    data.update(
      file,
      (current) => {
        const parsed = v.safeParse(archive, current ?? { entries: [] })
        if (!parsed.success) return undefined
        parsed.output.entries.push({ path, persona: result.profile.id, revision, evidence })
        saved = true
        return parsed.output
      },
      { onCorrupt: 'preserve' }
    )
  } catch {
    return { ...result, evidenceLost: true }
  }
  return saved ? result : { ...result, evidenceLost: true }
}
