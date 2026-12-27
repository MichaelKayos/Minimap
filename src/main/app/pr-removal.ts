import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../shared/brands'
import { gitFolder } from '../../shared/git/worktrees'
import type { Assignment } from '../../shared/work-contexts/assignments'
import type { PullRequest } from '../../shared/pull-requests'
import type { Git } from '../ports/git'
import type { WorkContexts } from '../work-contexts'
import { createPullRequests, type PrParts } from '../pull-requests'

type Parts = Omit<PrParts, 'git'> & { workContexts: WorkContexts }

export function branchNeeded(
  items: readonly Pick<PullRequest, 'branch' | 'base' | 'closed' | 'merged'>[],
  branch: string | null
) {
  return branch !== null && items.some((p) => !p.merged && !p.closed && (p.branch === branch || p.base === branch))
}

/** Die erste Zuordnung eines Stands ist seine Hauptkopie. Bei gleichem Zeitstempel beide behalten. */
export function mainCheckout(assignments: readonly Pick<Assignment, 'here' | 'contextId' | 'status' | 'created'>[]) {
  return assignments.some(
    (item) =>
      item.here &&
      item.status !== 'replaced' &&
      !assignments.some((other) => other.contextId === item.contextId && other.created < item.created)
  )
}

/** Eine am Hauptort fehlende oder abweichende PR-Datei darf beim Aufräumen nicht verloren gehen. */
export async function recordsAtRisk(
  files: Pick<Parts['files'], 'list' | 'readText'>,
  root: AbsolutePath,
  folder: AbsolutePath
) {
  const directory = childEntry(ROOT_ENTRY, '.minimap', 'pull-requests')
  const listing = await files.list(folder, directory, { links: true })
  if ('reason' in listing) return listing.reason !== 'missing'
  async function sameContent(name: string) {
    const path = childEntry(directory, name)
    if (!path) return false
    const read = (from: AbsolutePath) => files.readText(from, path, { maxBytes: 1024 * 1024 })
    const [here, there] = await Promise.all([read(folder), read(root)])
    return 'text' in here && 'text' in there && here.text === there.text
  }
  for (const entry of listing) {
    if (!entry.name.endsWith('.md')) continue
    if (entry.kind !== 'file' || entry.link || !(await sameContent(entry.name))) return true
  }
  return false
}

async function protectedCheckout(parts: Parts, root: AbsolutePath, path: string) {
  const { workContexts } = parts
  // Ein von Git gemeldeter Ordner ohne eigene Projektbindung ist noch kein Arbeitsstand.
  // Gibt es im Projekt gar keine Zuordnungen, bleibt nur die Sicherung der lokalen Records.
  const known = await workContexts.assignments(root)
  if (!('value' in known)) return true
  if (!known.value.length) return recordsAtRisk(parts.files, root, gitFolder(path))
  const project = await workContexts.projectId(root)
  const linked = await workContexts.projectId(path)
  if (!('value' in project) || !('value' in linked) || project.value !== linked.value) return true
  const assignments = await workContexts.assignments(path)
  if (!('value' in assignments) || mainCheckout(assignments.value)) return true
  return recordsAtRisk(parts.files, root, gitFolder(path))
}

/** Nur für das von Git frisch geprüfte Ziel. Ein unbekanntes Projekt erlaubt keine Löschung. */
export function createRemovalProtection(parts: Parts, git: () => Git) {
  return async (environment: string, branch: string | null, path?: string): Promise<boolean> => {
    try {
      const root = gitFolder(environment)
      const read = await createPullRequests({ ...parts, git: git() }).list(root)
      if ('reason' in read || read.value.invalid || branchNeeded(read.value.items, branch)) return true
      return path ? await protectedCheckout(parts, root, path) : false
    } catch {
      return true
    }
  }
}
