/**
 * Die Gespräche der Prüfung eines Tickets lesen (erweiterungen/27): Journal der Notizen des Workflows plus die
 * Verknüpfungen, die die Fähigkeit `review-threads` liefert. Die Umgebung kommt nur vom fragenden Fenster. Senden und
 * Verwerfen gehören dem Anbieter; der Workflow kennt keinen.
 */
import type { ImplOf } from '../../shared/capabilities'
import {
  linkedThread,
  projectReviewThread,
  type ReviewLink,
  type ReviewThreadQuery
} from '../../shared/workflow/review-thread'
import type { ReviewProfile } from '../ports/review-profile'
import type { Connection } from '../ports/connection'
import type { WindowRegistry } from '../ports/window-registry'
import type { ReviewNotes } from '../../shared/workflow/review-notes'
import { createReviewNotes } from './review-notes'

/** Die Haupt-Seite der Fähigkeit, wie sie der Workflow nutzt. */
export type ReviewThreadsMain = ImplOf<'review-threads', 'main'>
type Registry = Pick<WindowRegistry, 'environmentOf'>
const unavailable = { reason: 'unavailable' } as const

/**
 * Wurzel und Kennung der Gespräche für das Fenster. `none`: Der Anbieter führt dort keine, es gilt der Ordner des
 * Fensters. `undefined`: keine Zuordnung (gescheitert, nicht erreichbar oder Fenster gewechselt).
 */
export async function reviewBinding(sender: Connection, registry: Registry, threads: Pick<ReviewThreadsMain, 'root'>) {
  const context = registry.environmentOf(sender)?.path
  if (!context) return
  try {
    const resolved = await threads.root({ context })
    if (sender.isClosed() || registry.environmentOf(sender)?.path !== context) return
    if ('value' in resolved) return resolved.value
    if (resolved.reason === 'none') return 'none' as const
  } catch {
    // Ein nicht auflösbarer Verweis darf nie zu einer anderen Umgebung führen.
    return
  }
}

async function linksOf(threads: ReviewThreadsMain, id: string): Promise<Map<string, ReviewLink> | undefined> {
  const read = await threads.links({ id }).catch(() => unavailable)
  return 'value' in read ? new Map(read.value.map(({ path, link }) => [path, link])) : undefined
}

/** Das Gespräch eines Tickets aus seinem Journal und seiner Verknüpfung. */
const threadAt = (id: string, path: string, journal: ReviewNotes['journal'], links: Map<string, ReviewLink>) =>
  linkedThread(id, path, projectReviewThread(id, path, journal), links.get(path))

/** Der Verlauf der Prüfung je Ticket und seine Verknüpfung mit dem Chat. */
export function createReviewThreads(registry: Registry, data: ReviewProfile | undefined, threads: ReviewThreadsMain) {
  const notes = data && createReviewNotes(data)
  async function bound(sender: Connection) {
    const binding = await reviewBinding(sender, registry, threads)
    return binding === 'none' ? undefined : binding
  }
  return {
    async reviewThreads(_input: unknown, sender: Connection) {
      const binding = await bound(sender)
      if (!binding || !notes) return unavailable
      const result = notes.journals(binding.root)
      if ('reason' in result) return unavailable
      const links = await linksOf(threads, binding.id)
      if (!links) return unavailable
      const journals = new Map(result.entries.map((entry) => [entry.path, entry.journal]))
      const all = [...new Set([...journals.keys(), ...links.keys()])].flatMap(
        (path) => threadAt(binding.id, path, journals.get(path) ?? [], links) ?? []
      )
      return { threads: all }
    },
    async reviewThread({ path, reference }: ReviewThreadQuery, sender: Connection) {
      const binding = await bound(sender)
      if (!binding || !notes) return unavailable
      if (reference && (reference.environment !== binding.id || reference.ticket !== path)) return unavailable
      const state = notes.read(binding.root, path)
      if ('reason' in state) return unavailable
      const links = await linksOf(threads, binding.id)
      if (!links) return unavailable
      const thread = threadAt(binding.id, path, state.journal, links)
      if (reference && reference.threadId !== thread?.reference.threadId) return unavailable
      return thread ? { thread } : { reason: 'missing' as const }
    }
  }
}
