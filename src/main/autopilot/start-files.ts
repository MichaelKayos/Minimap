import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { gitFolder } from '../../shared/git/worktrees'
import { readTicket } from '../../shared/workflow/markdown'
import type { Ticket } from '../../shared/workflow/model'
import type { EnvironmentFiles } from '../ports/environment-files'

export interface SelectedTicket {
  ticket: Ticket
  base: AbsolutePath
  mainRevision: string | null
}

/** Auch bei einer eigenen Fassung im Worktree kann im Hauptordner eine Session dazugekommen sein. */
export async function sameRevision(
  files: EnvironmentFiles,
  plan: SelectedTicket,
  environment: AbsolutePath,
  folder: AbsolutePath
) {
  const copy = await files.readText(folder, plan.ticket.path)
  if ('reason' in copy || copy.version !== plan.ticket.hash) return false
  const main = await files.readText(environment, plan.ticket.path)
  if ('reason' in main) return main.reason === 'missing' && plan.mainRevision === null
  return main.version === plan.mainRevision
}

/** Das Ticket unter `base`; `undefined`, wenn die Datei fehlt, nicht lesbar ist oder kein Ticket ist. */
async function ticketAt(files: EnvironmentFiles, base: AbsolutePath, entry: EntryPath): Promise<Ticket | undefined> {
  const read = await files.readText(base, entry)
  return 'reason' in read ? undefined : readTicket(entry, read.text, read.version)
}

/**
 * Das Ticket und der Ordner, aus dem es gilt: Hat das Ticket schon einen
 * Worktree, seine Fassung dort (worktree-management/12); fehlt sie dort, die
 * des Hauptordners. `undefined`, wenn keine lesbar ist.
 */
export async function startingTicket(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  existing: string | undefined,
  entry: EntryPath
): Promise<SelectedTicket | undefined> {
  const read = await files.readText(environmentPath, entry)
  if ('reason' in read && read.reason !== 'missing') return undefined
  const main = 'reason' in read ? undefined : readTicket(entry, read.text, read.version)
  if (existing !== undefined) {
    const there = await ticketAt(files, gitFolder(existing), entry)
    if (there) {
      const sessions = [...new Set([...there.sessions, ...(main?.sessions ?? [])])]
      return { ticket: { ...there, sessions }, base: gitFolder(existing), mainRevision: main?.hash ?? null }
    }
  }
  return main && { ticket: main, base: environmentPath, mainRevision: main.hash }
}

/**
 * Legt die Dateien `needed`, die im Worktree fehlen, als Kopie aus dem
 * Hauptordner hinein; was dort schon liegt, bleibt. Schreibt nie in den
 * Hauptordner und nie über eine vorhandene Datei. Gibt die Dateien zurück,
 * die sich nicht hineinlegen ließen.
 */
export async function intoWorktree(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  folder: AbsolutePath,
  needed: readonly EntryPath[]
): Promise<EntryPath[]> {
  const failed: EntryPath[] = []
  for (const entry of needed) {
    if (!('reason' in (await files.readText(folder, entry)))) continue
    if (!(await copied(files, { from: environmentPath, to: folder }, entry))) failed.push(entry)
  }
  return failed
}

/** Kopiert eine Datei aus dem Hauptordner in den Worktree; nie über eine vorhandene. */
async function copied(
  files: EnvironmentFiles,
  { from, to }: { from: AbsolutePath; to: AbsolutePath },
  entry: EntryPath
): Promise<boolean> {
  const main = await files.readText(from, entry)
  if ('reason' in main) return false
  const parent = childEntry(ROOT_ENTRY, ...entry.split('/').slice(0, -1))
  // `makeFolder` gibt sonst einen Text (`created`, `exists`); `'reason' in` ginge auf einem Text nicht.
  if (parent !== undefined && typeof (await files.makeFolder(to, parent, { parents: true })) === 'object') return false
  return !('reason' in (await files.createExclusive(to, entry, main.text)))
}
