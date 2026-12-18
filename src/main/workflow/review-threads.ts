import {
  projectReviewThread,
  type ReviewQuestion,
  type ReviewThread,
  type ReviewThreadQuery
} from '../../shared/agent-inbox/review-thread'
import type { NewChatInput, SendChatMessage, ChatWriteResult } from '../../shared/agent-inbox/chat-writes'
import { reviewLinks, type InboxCoordinator } from '../agent-inbox'
import type { AppData } from '../ports/app-data'
import type { Connection } from '../ports/connection'
import type { WindowRegistry } from '../ports/window-registry'
import { createSerially } from './board'
import { createReviewNotes } from './review-notes'

type Registry = Pick<WindowRegistry, 'environmentOf'>
type Coordinator = Pick<InboxCoordinator, 'reviewRoot'>
const unavailable = { reason: 'unavailable' } as const

export async function reviewBinding(sender: Connection, registry: Registry, coordinator: Coordinator) {
  const context = registry.environmentOf(sender)?.path
  if (!context) return
  try {
    const resolved = await coordinator.reviewRoot(context)
    if (sender.isClosed() || registry.environmentOf(sender)?.path !== context) return
    if ('value' in resolved) return resolved.value
  } catch {
    // Ein nicht auflösbarer Verweis darf nie zu einer anderen Umgebung führen.
    return
  }
}

function linked(
  environment: string,
  path: string,
  source: ReturnType<typeof projectReviewThread>,
  record: ReturnType<ReturnType<typeof reviewLinks>['read']>
): ReviewThread | undefined {
  if (!record) return source
  const { threadId, chatId, pending } = record
  return { reference: { environment, ticket: path, threadId }, events: source?.events ?? [], chatId, pending }
}
/** Der Verlauf der Prüfung je Ticket und seine Verknüpfung mit dem Chat. Die Umgebung kommt nur vom fragenden Fenster. */
export function createReviewThreads(
  registry: Registry,
  data?: AppData,
  coordinator?: Coordinator,
  post?: (input: NewChatInput | SendChatMessage, sender: Connection) => Promise<ChatWriteResult>
) {
  const notes = data && createReviewNotes(data)
  /** Eine Warteschlange je Zusammenbau: Senden und Verwerfen desselben Tickets laufen nacheinander. */
  const serially = createSerially()
  return {
    async askReview(question: ReviewQuestion, sender: Connection) {
      const binding = coordinator && (await reviewBinding(sender, registry, coordinator))
      if (!binding || !notes || !data || !post) return unavailable
      const state = notes.read(binding.root, question.path)
      if ('reason' in state) return unavailable
      return reviewLinks(data, binding.id, serially).send(question, state.journal[0]?.note.id, (input) =>
        post(input, sender)
      )
    },
    async discardReview({ path, requestId }: { path: string; requestId: string }, sender: Connection) {
      const binding = coordinator && (await reviewBinding(sender, registry, coordinator))
      if (!binding || !data) return unavailable
      return reviewLinks(data, binding.id, serially).discard(path, requestId)
    },
    async reviewThreads(_input: unknown, sender: Connection) {
      const binding = coordinator && (await reviewBinding(sender, registry, coordinator))
      if (!binding || !notes) return unavailable
      const result = notes.journals(binding.root)
      if ('reason' in result) return unavailable
      const links = data && reviewLinks(data, binding.id, serially).all()
      if (!links) return unavailable
      const journals = new Map(result.entries.map((entry) => [entry.path, entry.journal]))
      const threads = [...new Set([...journals.keys(), ...links.keys()])].flatMap(
        (path) =>
          linked(binding.id, path, projectReviewThread(binding.id, path, journals.get(path) ?? []), links.get(path)) ??
          []
      )
      return { threads }
    },
    async reviewThread({ path, reference }: ReviewThreadQuery, sender: Connection) {
      const binding = coordinator && (await reviewBinding(sender, registry, coordinator))
      if (!binding || !notes) return unavailable
      if (reference && (reference.environment !== binding.id || reference.ticket !== path)) return unavailable
      const state = notes.read(binding.root, path)
      if ('reason' in state) return unavailable
      const links = data && reviewLinks(data, binding.id, serially).all()
      if (!links) return unavailable
      const thread = linked(binding.id, path, projectReviewThread(binding.id, path, state.journal), links.get(path))
      if (reference && reference.threadId !== thread?.reference.threadId) return unavailable
      return thread ? { thread } : { reason: 'missing' as const }
    }
  }
}
