/**
 * Abgleich mit der Plattform (azure-devops/12). Der Abruf dauert und hält darum keine Sperre: Sterne, Rang, Befunde und
 * andere PRs bleiben änderbar, und das Übernehmen liest den Stand neu. Hat Minimap inzwischen selbst bei der Plattform
 * geschrieben, ist die geholte Liste älter als der eigene Stand und wird verworfen.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { PrResult, PrSnapshot } from '../../shared/pull-requests'
import type { PullRequestGit } from '../ports/pull-request-git'
import type { createProjectLock } from './project-lock'

type Fetched = Awaited<ReturnType<PullRequestGit['sync']>>
type List = Extract<Fetched, { value: unknown }>['value']

export function createSync(parts: {
  lock: ReturnType<typeof createProjectLock>
  /** Ohne Liste gibt es keine Plattform; dann zählt nur, was vom Git-Server kam. */
  fetch: (root: AbsolutePath, project: string, signal: AbortSignal) => Promise<Fetched | { value: undefined }>
  store: (root: AbsolutePath, project: string, list: List | undefined) => Promise<PrResult<PrSnapshot>>
}) {
  const running = new Set<string>()
  const writes = new Map<string, number>()
  const count = (project: string) => writes.get(project) ?? 0

  async function run(root: AbsolutePath, project: string, signal: AbortSignal): Promise<PrResult<PrSnapshot>> {
    const before = count(project)
    const list = await parts.fetch(root, project, signal)
    if (signal.aborted) return { reason: 'cancelled' }
    if ('reason' in list) return list
    return parts.lock.next(project, async () => {
      // Während des Wartens auf die Sperre kann der Abbruch noch kommen.
      if (signal.aborted) return { reason: 'cancelled' }
      return count(project) === before ? parts.store(root, project, list.value) : { reason: 'stale' }
    })
  }

  return {
    /** Nach jedem Schreiben bei der Plattform, solange die Sperre des Projekts noch gehalten wird. */
    written: (project: string) => void writes.set(project, count(project) + 1),

    async run(root: AbsolutePath, project: string, signal: AbortSignal): Promise<PrResult<PrSnapshot>> {
      if (running.has(project)) return { reason: 'busy' }
      running.add(project)
      try {
        return await run(root, project, signal)
      } finally {
        running.delete(project)
      }
    }
  }
}
