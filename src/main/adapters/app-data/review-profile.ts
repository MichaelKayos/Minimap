import * as v from 'valibot'
import { asObject } from '../../../shared/util/as-object'
import { evidenceState, type EvidenceReply } from '../../../shared/workflow/point-evidence'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { storedReviewLink, type StoredReviewLink, type ReviewProfile } from '../../ports/review-profile'
import { jsonAssignments } from './assignments-review'
import { createReviewHistory } from './review-history'
import { extraDecisions } from './extra-choices'
import { fileReviews } from './file-review'
import { createIndependentStore } from './independent-store'
import { jsonReviewDocuments } from './review-documents'

const history = v.record(
  v.string(),
  v.nullable(v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(8640000000000000)))
)

const invalid = { reason: 'invalid' } as const
const failed = { reason: 'failed' } as const
function decode(value: unknown): EvidenceReply {
  if (value === undefined) return { entries: [] }
  const reply = v.safeParse(evidenceState, value)
  return reply.success ? reply.output : invalid
}

function chatLinks(data: AppData, environment: string) {
  const stored = data.readChecked(APP_FILES.reviewChatLinks)
  if (!stored.ok) return
  const links = new Map<string, StoredReviewLink>()
  const broken = new Set<string>()
  for (const [name, value] of Object.entries(stored.value ?? {})) {
    const parts = v.safeParse(v.pipe(v.string(), v.parseJson(), v.tuple([v.string(), v.string()])), name)
    if (!parts.success || parts.output[0] !== environment) continue
    const parsed = v.safeParse(storedReviewLink, value)
    if (parsed.success) links.set(parts.output[1], parsed.output)
    else broken.add(parts.output[1])
  }
  return { links, broken }
}

export function jsonReviews(data: AppData): ReviewProfile {
  return {
    ...jsonAssignments(data),
    documents: jsonReviewDocuments(data),
    history: createReviewHistory(data),
    files: fileReviews(data),
    extras: extraDecisions(data),
    independent: (now) => createIndependentStore(data, now),
    links: (root) => chatLinks(data, root),
    saveLink(root, path, link) {
      try {
        return data.setKey(APP_FILES.reviewChatLinks, JSON.stringify([root, path]), link) !== false
      } catch {
        return false
      }
    },
    times(root, board) {
      const read = data.readChecked(APP_FILES.reviewTimes)
      if (!read.ok) return undefined
      const saved = v.safeParse(history, read.value?.[JSON.stringify([root, board])])
      return saved.success ? saved.output : {}
    },
    saveTimes(root, board, value) {
      try {
        return data.setKey(APP_FILES.reviewTimes, JSON.stringify([root, board]), value) !== false
      } catch {
        return false
      }
    },
    evidence(root, path, change) {
      const key = JSON.stringify([root, path])
      const file = APP_FILES.pointEvidence
      const read = data.readChecked(file)
      if (!read.ok) return failed
      if (!change) return decode(read.value?.[key])
      let result: EvidenceReply = failed
      try {
        data.update(
          file,
          (current) => {
            const stored = asObject(current)
            const before = decode(stored[key])
            result = 'reason' in before ? before : change(before)
            return 'reason' in result ? undefined : { ...stored, [key]: result }
          },
          { onCorrupt: 'preserve' }
        )
        return result
      } catch {
        return failed
      }
    }
  }
}
