import { isDeepStrictEqual } from 'node:util'
import * as v from 'valibot'
import { interviewArchive, research, drafts, evidence, type ResearchProfile } from '../../ports/research-profile'
import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'

const reasons = { io: 'failed', corrupt: 'corrupt', 'unsupported-version': 'newer' } as const

/** Die private Kopie darf nur den Stand ersetzen, aus dem sie entstanden ist. */
export function jsonResearch(data: AppData): ResearchProfile {
  function snapshot<T>(file: AppFile, schema: v.GenericSchema<unknown, T>, empty: T) {
    const read = data.read(file)
    if (!read.ok) return { reason: reasons[read.reason] }
    const parsed = v.safeParse(schema, read.value ?? empty)
    if (!parsed.success) return { reason: 'corrupt' } as const
    const before = read.value
    function save(): 'saved' | 'conflict' | 'failed' {
      if (!parsed.success || !v.is(schema, parsed.output)) return 'failed'
      const written = data.update(file, (current) => (isDeepStrictEqual(current, before) ? parsed.output : undefined), {
        onCorrupt: 'preserve'
      })
      if (written.ok) return 'saved'
      // Seit dem Lesen kaputt oder von einer neueren Fassung ersetzt: ein anderer Stand.
      return written.reason === 'io' ? 'failed' : 'conflict'
    }
    return { value: parsed.output, save }
  }
  return {
    interviews: () => snapshot(APP_FILES.interviews, interviewArchive, { folders: [] }),
    research: () => snapshot(APP_FILES.researchPool, research, { environments: [] }),
    drafts: () => snapshot(APP_FILES.personaDrafts, drafts, { entries: [] }),
    evidence: () => snapshot(APP_FILES.personaEvidence, evidence, { entries: [] })
  }
}
