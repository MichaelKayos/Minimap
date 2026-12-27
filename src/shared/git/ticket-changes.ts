import type { Session } from '../session'
import { compareText } from '../util/compare'
import type { Ticket } from '../workflow/model'
import { ownsTicket } from './worktree-preselect'
import type { WorktreeView } from './worktrees'
import type { WorktreeDetails } from './worktree-details'

/** Eine bloße Feature-Zuordnung reicht hier anders als beim Sessionstart nicht aus. */
export function ticketWorktrees(
  ticket: Ticket,
  trees: readonly WorktreeView[],
  find: (id: string) => Pick<Session, 'worktree'> | undefined
) {
  const paths = new Set(ticket.sessions.map((id) => find(id)?.worktree))
  if (ticket.worktree) paths.add(ticket.worktree)
  return trees
    .filter((tree) => tree.state?.kind !== 'missing' && (paths.has(tree.path) || ownsTicket(tree.owner, ticket)))
    .sort((a, b) => b.since - a.since || compareText(a.path, b.path))
}

// Dieselbe geordnete Darstellung für Hauptprozess und Oberfläche. Der Hash
// verbirgt den lokalen Worktree-Pfad auch im späteren Rückgabekommentar.
function patchIdentity(
  worktree: string,
  detail: Pick<WorktreeDetails, 'head' | 'uncommitted'>,
  stamps: readonly (string | null)[]
) {
  return JSON.stringify([
    worktree,
    detail.head,
    detail.uncommitted?.map(({ path, from, change, staging }, i) => [path, from, change, staging, stamps[i]])
  ])
}

// Der Teilvergleich erkennt Änderungen der lesbaren Dateien und der Pfade,
// kann aber nie die Gleichheit aller offenen Inhalte belegen.
export async function patchVersion(
  worktree: string,
  detail: Pick<WorktreeDetails, 'head' | 'uncommitted'>,
  stamps: readonly (string | null)[],
  digest: (text: string) => string | Promise<string>
) {
  const files = detail.uncommitted
  const partial =
    !files ||
    files.length !== stamps.length ||
    stamps.includes(null) ||
    files.some((file) => file.change === 'conflict' || file.path.endsWith('/'))
  const hash = partial || stamps.length ? await digest(patchIdentity(worktree, detail, stamps)) : undefined
  return { fingerprint: partial ? undefined : hash, partialFingerprint: partial ? hash : undefined }
}

type Lines = { added: number; deleted: number }
type Comparison = Pick<WorktreeDetails, 'files' | 'fileCount' | 'head' | 'uncommitted'>
const incomplete = { reason: 'incomplete' } as const

/** Die zwei angezeigten Diffs eines Pfads zählen mit ihren jeweiligen Zeilen, aber als eine Datei.
 * Ein gekürzter Vergleich und ein ungeöffneter neuer Ordner liefern keine Teilsumme. */
export function changeSummary(details: Comparison, open: ReadonlyMap<string, Lines> = new Map()) {
  const { files, fileCount, head, uncommitted } = details
  if (!head || !files) return { reason: 'unknown-base' } as const
  if (files.length !== fileCount || !uncommitted) return incomplete
  const paths = new Set<string>()
  let added = 0
  let deleted = 0
  for (const file of files) {
    if (file.added === null || file.deleted === null) return incomplete
    paths.add(file.path)
    added += file.added
    deleted += file.deleted
  }
  for (const file of uncommitted) {
    const lines = open.get(file.path)
    if (!lines || file.path.endsWith('/') || file.change === 'conflict') return incomplete
    paths.add(file.path)
    added += lines.added
    deleted += lines.deleted
  }
  return { files: paths.size, added, deleted }
}
