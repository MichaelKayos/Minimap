import type { ResearchProfile } from '../ports/research-profile'
import type { PersonaEvidence, PersonaSave } from '../../shared/contract/personas'
import type { AbsolutePath } from '../../shared/brands'
import { accessResearchPool } from './research-pool'

const failed = { reason: 'failed' } as const
export function readEvidence(data: ResearchProfile, path: AbsolutePath, persona: string) {
  const read = data.evidence()
  if ('reason' in read) return failed
  const versions: Record<string, PersonaEvidence> = {}
  for (const row of read.value.entries) {
    if (row.path === path && row.persona === persona) versions[row.revision] = row.evidence
  }
  return { versions }
}
export function validSources(data: ResearchProfile, path: AbsolutePath, persona: string, evidence: PersonaEvidence) {
  const ids = Object.keys(evidence.links)
  if (!ids.length) return true
  const pool = accessResearchPool(data, path)
  if ('reason' in pool) return false
  const assigned = new Set(pool.notes.filter((n) => n.personaIds?.includes(persona)).map((n) => n.id))
  return ids.every((key) => assigned.has(key))
}

// Erst die tatsächlich geschriebene Fassung liefert die lokale Zielkennung.
export function bindEvidence(
  data: ResearchProfile,
  path: AbsolutePath,
  result: PersonaSave,
  evidence?: PersonaEvidence
): PersonaSave {
  if (!evidence || 'reason' in result) return result
  const revision = result.history?.at(-1)?.id
  if (!revision) return { ...result, evidenceLost: true }
  const read = data.evidence()
  if ('reason' in read) return { ...result, evidenceLost: true }
  read.value.entries.push({ path, persona: result.profile.id, revision, evidence })
  return read.save() === 'saved' ? result : { ...result, evidenceLost: true }
}
