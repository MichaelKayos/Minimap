import { createHash } from 'node:crypto'
import { isFullHash } from '../../shared/git/history'
import type { ReviewDiff, ReviewDiffRequest } from '../../shared/git/review-diff'
import type { Ticket } from '../../shared/workflow/model'
import type { Assignment } from '../../shared/workflow/assignment'
import { independentMaterialBudget } from '../../shared/workflow/independent-review'
import type { GitReview } from '../ports/git'
import type { AbsolutePath } from '../../shared/brands'
import type { CommittedFile, UncommittedFile } from '../../shared/git/worktree-details'

/** Die Selbsteinschätzung steckt auch im Patch der Ticketdatei, Belege unter `issues/assets/`, Runbooks unter `issues/runbooks/`.
 * Keine Tickettexte, Anhänge, Sitzungsverläufe oder Commit-Kommentare an die Review. */
function excluded(path: string) {
  return /(?:^|\/)issues\/(?:[^/]+\.md$|assets\/|runbooks\/)/i.test(path) || path.startsWith('.minimap/')
}

type Read = Awaited<ReturnType<GitReview['read']>>
type Trees = { reviewRead: (root: AbsolutePath, path: string) => Promise<Read> | Read }

/**
 * Das Material der unabhängigen Review aus einer eigenen Lesung des Worktrees.
 * `revision` kennzeichnet den Code-Stand: Auftrag und Änderungen ohne Ticketdateien.
 * Ein Commit, der nur Ticketdateien ändert, lässt sie gleich.
 */
export async function reviewMaterial(root: AbsolutePath, item: Ticket, original: Assignment | null, trees: Trees) {
  const path = item.worktree
  if (!path || !original || !original.criteria.length || original.sources.some((s) => s.text === null)) return
  const { details, diff } = await trees.reviewRead(root, path)
  if (!details.ok || !details.head || !isFullHash(details.head)) return
  const head = details.head
  const room = independentMaterialBudget - JSON.stringify({ original, head, changes: [] }).length
  const changes = await changesOf(path, details, diff, room)
  if (!changes?.length) return
  const brief = JSON.stringify({ original, head, changes })
  if (brief.length > independentMaterialBudget) return
  const revision = createHash('sha256').update(JSON.stringify({ original, changes })).digest('hex')
  const binary = changes.flatMap((change) => ('binary' in change ? [change.path] : []))
  return { brief, head, revision, binary }
}

/** Die Reihenfolge geht ins Kennzeichen ein. Bei Umbenennungen beide Namen prüfen. */
function* reviewFiles(files: CommittedFile[], uncommitted: UncommittedFile[]) {
  for (const [source, entries] of [
    ['committed', files],
    ['open', uncommitted]
  ] as const) {
    for (const entry of entries) {
      if (excluded(entry.path) || (entry.from && excluded(entry.from))) continue
      yield { source, entry }
    }
  }
}

type Listing = Extract<Read['details'], { ok: true }>

/** Binäre Dateien stehen ohne Inhalt in der Liste; die Review nennt sie als ungeprüft. */
async function changesOf(
  path: string,
  details: Listing,
  diff: (input: ReviewDiffRequest) => Promise<ReviewDiff>,
  room: number
) {
  const { files, uncommitted } = details
  if (!files || !uncommitted || files.length !== details.fileCount) return
  const changes = []
  let remaining = room
  for (const { source, entry } of reviewFiles(files, uncommitted)) {
    const patch = await diff({ path, source, file: entry.path })
    const binary = 'reason' in patch ? patch.reason === 'binary' : patch.binary
    if ('reason' in patch && !binary) return
    const base = { source, path: entry.path, from: entry.from, change: entry.change }
    const change = binary || 'reason' in patch ? { ...base, binary: true } : { ...base, hunks: patch.hunks }
    remaining -= JSON.stringify(change).length + 1
    if (remaining < 0) return
    changes.push(change)
  }
  return changes
}
