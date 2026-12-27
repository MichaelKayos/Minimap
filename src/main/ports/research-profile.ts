import * as v from 'valibot'
import { interviewState } from '../../shared/contract/interviews'
import { filledPath } from '../../shared/contract/values'
import { researchNote, researchInsight } from '../../shared/contract/research-pool'
import { personaDraft, personaEvidence, personaProfile } from '../../shared/contract/personas'

const folder = v.strictObject({
  path: filledPath,
  revision: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  state: interviewState,
  grants: v.record(v.pipe(v.string(), v.uuid()), v.pipe(v.string(), v.nonEmpty()))
})
export type Folder = v.InferOutput<typeof folder>
function uniqueFolders(folders: Folder[]) {
  const paths = new Set<string>()
  for (const { path } of folders) {
    if (paths.has(path)) return false
    paths.add(path)
  }
  return true
}

export const interviewArchive = v.strictObject({ folders: v.pipe(v.array(folder), v.check(uniqueFolders)) })
export const collection = v.strictObject({
  path: filledPath,
  insights: v.exactOptional(v.array(researchInsight)),
  notes: v.pipe(
    v.array(researchNote),
    v.check((notes) => new Set(notes.map((note) => note.id)).size === notes.length)
  )
})
export const research = v.strictObject({
  environments: v.pipe(
    v.array(collection),
    v.check((items) => new Set(items.map((item) => item.path)).size === items.length)
  )
})
const id = personaProfile.entries.id
export const evidence = v.strictObject({
  entries: v.array(
    v.strictObject({
      path: v.string(),
      persona: id,
      revision: id,
      evidence: personaEvidence
    })
  )
})
export const drafts = v.strictObject({ entries: v.array(v.strictObject({ path: v.string(), draft: personaDraft })) })

interface Snapshot<T> {
  value: T
  save(): 'saved' | 'conflict' | 'failed'
}
type Read<T> = Snapshot<T> | { reason: 'failed' | 'corrupt' | 'newer' }
export interface ResearchProfile {
  interviews(): Read<v.InferOutput<typeof interviewArchive>>
  research(): Read<v.InferOutput<typeof research>>
  drafts(): Read<v.InferOutput<typeof drafts>>
  evidence(): Read<v.InferOutput<typeof evidence>>
}
