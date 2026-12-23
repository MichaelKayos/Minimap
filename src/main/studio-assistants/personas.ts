import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import {
  personaProfile,
  personaRevision,
  type PersonaRevision,
  type PersonaRelease,
  type PersonaList,
  type PersonaProfile,
  type PersonaSave,
  type PersonaItem
} from '../../shared/contract/personas'
import type { EnvironmentFiles } from '../ports/environment-files'
import { STUDIO_FOLDER } from '../../shared/studio/folder'

const folder = childEntry(STUDIO_FOLDER, 'personas')
const limit = 4 * 1024 * 1024
const stored = v.pipe(
  v.string(),
  v.parseJson(),
  v.union([
    v.strictObject({ schema: v.literal(1), ...personaProfile.entries }),
    v.strictObject({
      schema: v.literal(2),
      id: personaProfile.entries.id,
      history: v.pipe(v.array(personaRevision), v.minLength(1))
    })
  ])
)
function initial(profile: PersonaProfile): PersonaRevision {
  return { profile, id: profile.id, origin: null, assumption: '', confidence: 'open', rationale: '' }
}
function validHistory(id: string, history: PersonaRevision[]) {
  const seen = new Set<string>()
  for (const entry of history) {
    if (entry.profile.id !== id || seen.has(entry.id)) return false
    if (seen.size === 0) {
      if (entry.origin !== null) return false
    } else if (!entry.origin || !seen.has(entry.origin) || !entry.rationale.trim()) return false
    seen.add(entry.id)
  }
  return true
}
function parseHistory(text: string, name: string) {
  const result = v.safeParse(stored, text)
  if (!result.success || result.output.id + '.json' !== name) return
  const data = result.output
  if (data.schema === 2) return validHistory(data.id, data.history) ? data.history : undefined
  const { id, name: display, role, goal, conditions } = data
  return [initial({ id, name: display, role, goal, conditions })]
}

export async function listPersonas(files: EnvironmentFiles, environment: AbsolutePath): Promise<PersonaList> {
  const entries = await files.list(environment, folder)
  if ('reason' in entries) return entries.reason === 'missing' ? { items: [], problems: [] } : entries
  const items: PersonaItem[] = []
  const problems: string[] = []
  const names = entries
    .filter((e) => e.kind === 'file' && e.name.endsWith('.json'))
    .map((e) => e.name)
    .sort()
  for (const name of names) {
    const entry = childEntry(folder, name)
    if (!entry) {
      problems.push(name)
      continue
    }
    const read = await files.readText(environment, entry, { maxBytes: limit })
    if (!('reason' in read)) {
      const history = parseHistory(read.text, name)
      const profile = history?.at(-1)?.profile
      if (profile) {
        items.push({ profile, history, version: read.version })
        continue
      }
    }
    problems.push(name)
  }
  return { items, problems }
}

export async function savePersona(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  profile: PersonaProfile,
  version: string | null,
  release?: PersonaRelease
): Promise<PersonaSave> {
  if (!v.is(personaProfile, profile)) return { reason: 'failed' }
  const name = profile.id + '.json'
  const entry = childEntry(folder, name)
  if (!entry) return { reason: 'failed' }
  const text = JSON.stringify({ schema: 1, ...profile }, null, 2) + '\n'
  if (version === null) {
    const made = await files.makeFolder(environment, folder, { parents: true })
    if (typeof made === 'object') return made
    const created = await files.createExclusive(environment, entry, text)
    return 'reason' in created ? created : { profile, history: [initial(profile)], version: created.version }
  }
  if (!release?.rationale.trim()) return { reason: 'changed' }
  return publish(files, environment, entry, profile, version, release)
}
async function publish(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  entry: EntryPath,
  profile: PersonaProfile,
  version: string,
  release: PersonaRelease
): Promise<PersonaSave> {
  const name = profile.id + '.json'
  const read = await files.readText(environment, entry, { maxBytes: limit })
  if ('reason' in read) return read
  if (read.version !== version) return { reason: 'changed' }
  const history = parseHistory(read.text, name)
  if (!history?.some((h) => h.id === release.origin)) return { reason: 'changed' }
  history.push({ id: randomUUID(), profile, ...release })
  const next = JSON.stringify({ schema: 2, id: profile.id, history }, null, 2) + '\n'
  if (Buffer.byteLength(next) > limit) return { reason: 'failed' }
  const changed = await files.update(environment, entry, (old) => (old === read.text ? next : undefined), {
    expect: { version }
  })
  if ('reason' in changed) return changed
  if (changed.text !== next) return { reason: 'changed' }
  return { profile, version: changed.version, history }
}
