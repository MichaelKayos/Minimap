import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import type { Assignment } from '../../shared/workflow/assignment'
import type { Observation, ReviewHistoryReply } from '../../shared/workflow/review-history'
import type { ExtraChoice, ExtraScope } from '../../shared/workflow/extra-changes'
import type { FileReview, reviewScope } from '../../shared/git/file-review'
import { independentReport, type IndependentSwitch } from '../../shared/workflow/independent-review'
import type { EvidenceReply } from '../../shared/workflow/point-evidence'
import type { ReviewNotes, reviewNotesReply } from '../../shared/workflow/review-notes'
import { returnSnapshot } from '../../shared/workflow/return-history'
import { inboxIdSchema } from '../../shared/agent-inbox/model'
import { reviewLink as workflowLink } from '../../shared/workflow/review-thread'

export const independentEntry = v.object({
  head: v.string(),
  revision: v.string(),
  report: v.nullable(independentReport),
  reason: v.optional(v.picklist(['incompatible'])),
  cliVersion: v.optional(v.nullable(v.string())),
  /** Das Anbieterkonto beim Start der Review; ältere Einträge haben keins (77.3). */
  account: v.optional(v.string()),
  at: v.optional(v.number())
})
export type ReviewEntry = v.InferOutput<typeof independentEntry>

export const reviewKey = (root: string, path: string) => JSON.stringify([root, path])

/** Die Verknüpfung des Workflows (`reviewLink`, erweiterungen/27) und die zuletzt gesendete Nachricht der Inbox. */
export const storedReviewLink = v.object({ ...workflowLink.entries, last: v.optional(inboxIdSchema) })
export type StoredReviewLink = v.InferOutput<typeof storedReviewLink>

const marker = v.array(v.object({ line: v.string(), count: v.pipe(v.number(), v.safeInteger(), v.minValue(1)) }))
export const returnLedger = v.object({
  entries: v.array(returnSnapshot),
  pending: v.optional(returnSnapshot),
  marker: v.optional(marker)
})
type ReturnLedger = v.InferOutput<typeof returnLedger>
export type ReturnMarker = v.InferOutput<typeof marker>

type Scope = v.InferOutput<typeof reviewScope>
type Unavailable = { reason: 'unavailable' }
export interface FileReviewStore {
  read(root: string, scope: Scope): FileReview | null | Unavailable
  save(root: string, change: Scope & { state: FileReview }): boolean
}
export interface ReviewDocuments {
  notes(
    root: AbsolutePath,
    path: string,
    change?: (before: ReviewNotes) => v.InferOutput<typeof reviewNotesReply>
  ): v.InferOutput<typeof reviewNotesReply>
  journals(root: AbsolutePath): { entries: { path: string; journal: ReviewNotes['journal'] }[] } | Unavailable
  history(root: AbsolutePath, path: string): ReturnLedger | undefined
  changeHistory(
    root: AbsolutePath,
    path: string,
    change: (history: ReturnLedger, notes: ReviewNotes | undefined) => boolean
  ): boolean
}
export interface ReviewProfile {
  documents: ReviewDocuments
  history: {
    read(root: AbsolutePath): ReviewHistoryReply
    set(root: AbsolutePath, enabled: boolean): ReviewHistoryReply
    record(root: AbsolutePath, path: string, kind: Observation['kind']): void
  }
  files: FileReviewStore
  extras: {
    read(root: string, scope: ExtraScope): ExtraChoice[] | Unavailable
    list(root: string, scope: ExtraScope): ExtraChoice[]
    choose(root: string, scope: ExtraScope, choice: ExtraChoice): boolean
  }
  independent(now: () => number): {
    enabled(root: AbsolutePath): boolean
    setEnabled(root: AbsolutePath, on: boolean): IndependentSwitch
    read(root: AbsolutePath, path: string): { ok: false } | { ok: true; value: ReviewEntry | undefined }
    write(root: AbsolutePath, path: string, value: Omit<ReviewEntry, 'at'>): boolean
    done(root: AbsolutePath, path: string, revision: string): boolean
    forget(): void
  }
  assignment(root: AbsolutePath, path: string): Assignment | null
  capture(root: AbsolutePath, value: Assignment): boolean
  times(root: AbsolutePath, board: string): Record<string, number | null> | undefined
  saveTimes(root: AbsolutePath, board: string, value: Record<string, number | null>): boolean
  evidence(
    root: AbsolutePath,
    path: string,
    change?: (before: Extract<EvidenceReply, { entries: unknown }>) => EvidenceReply
  ): EvidenceReply
  links(root: string): { links: Map<string, StoredReviewLink>; broken: Set<string> } | undefined
  saveLink(root: string, path: string, link: StoredReviewLink): boolean
}
