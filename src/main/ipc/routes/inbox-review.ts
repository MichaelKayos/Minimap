/**
 * Die Gespräche der Prüfung der Inbox (erweiterungen/27). `inboxReviewThreads` bietet sie dem Workflow als Fähigkeit
 * `review-threads` an (Haupt): Wurzel des Ordners über den Koordinator, Verknüpfungen der Tickets mit ihren Chats und
 * die Nachrichten eines Chats aus ihrem Lesemodell. Ihre Nachrichten passen auf das Modell des Workflows
 * (`ReviewMessage`) und gehen unverändert hinaus, damit eine gespeicherte Rückgabe dieselben Felder behält.
 *
 * `inboxReviewRoutes`: Rückfragen aus dem Prüfchat senden und verwerfen, Kanäle der Inbox (`inbox.ask-review`,
 * `inbox.discard-review`), die über ihre Verknüpfungen (`reviewLinks`) in ihre Chats schreiben. Der Workflow liest
 * nur; Wurzel und Kennung kommen aus derselben Umsetzung der Fähigkeit.
 *
 * Die Datei gehört zur Inbox (`scripts/quality/plugin-removal.json`, Muster `src/main/ipc/routes/inbox*.ts`) und ist
 * kein Routen-Modul des Kerns. Sie liegt hier, weil die fallow-Grenze `ipc` nicht auf `core-plugin-main` zugreifen
 * lässt; in den Teil-Ordner der Inbox zieht sie erst später.
 */
import type { ChatWriteResult, NewChatInput, SendChatMessage } from '../../../shared/agent-inbox/chat-writes'
import type { ImplOf } from '../../../shared/capabilities'
import type { ReviewQuestion } from '../../../shared/workflow/review-thread'
import { reviewLinks, type InboxCoordinator, type InboxReadModel } from '../../agent-inbox'
import type { ReviewProfile } from '../../ports/review-profile'
import type { Connection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import { createReviewNotes, createSerially, reviewBinding, type ReviewThreadsMain } from '../../workflow'

type Post = (input: NewChatInput | SendChatMessage, sender: Connection) => Promise<ChatWriteResult>
const unavailable = { reason: 'unavailable' } as const

interface ThreadParts {
  /** Ohne Koordinator führt die Inbox keine Gespräche: `root` antwortet `none`. */
  coordinator?: Pick<InboxCoordinator, 'reviewRoot'> | undefined
  model: Pick<InboxReadModel, 'current'>
  data?: ReviewProfile | undefined
}

/** Lesen braucht keine Warteschlange; Senden und Verwerfen haben ihre eigene (`inboxReviewRoutes`). */
const direct = <T>(_key: string, run: () => Promise<T>): Promise<T> => run()

export function inboxReviewThreads({ coordinator, model, data }: ThreadParts): ImplOf<'review-threads', 'main'> {
  return {
    async root({ context }) {
      if (!coordinator) return { reason: 'none' }
      const resolved = await coordinator.reviewRoot(context).catch(() => undefined)
      if (!resolved || !('value' in resolved)) return { reason: 'unresolved' }
      return { value: { root: resolved.value.root, id: resolved.value.id } }
    },
    async links({ id }) {
      const all = data && reviewLinks(data, id, direct).all()
      if (!all) return { reason: 'unavailable' }
      return { value: [...all].map(([path, { last: _last, ...link }]) => ({ path, link })) }
    },
    async messages({ root, chatId }) {
      return { value: model.current(root)?.threads.find((thread) => thread.id === chatId)?.messages ?? null }
    }
  }
}

export function inboxReviewRoutes(
  registry: Pick<WindowRegistry, 'environmentOf'>,
  data: ReviewProfile | undefined,
  threads: ReviewThreadsMain,
  post?: Post
) {
  const notes = data && createReviewNotes(data)
  /** Eine Warteschlange je Zusammenbau: Senden und Verwerfen desselben Tickets laufen nacheinander. */
  const serially = createSerially()
  async function bound(sender: Connection) {
    const binding = await reviewBinding(sender, registry, threads)
    return binding === 'none' ? undefined : binding
  }
  return {
    async askReview(question: ReviewQuestion, sender: Connection) {
      const binding = await bound(sender)
      if (!binding || !notes || !data || !post) return unavailable
      const state = notes.read(binding.root, question.path)
      if ('reason' in state) return unavailable
      return reviewLinks(data, binding.id, serially).send(question, state.journal[0]?.note.id, (input) =>
        post(input, sender)
      )
    },
    async discardReview({ path, requestId }: { path: string; requestId: string }, sender: Connection) {
      const binding = await bound(sender)
      if (!binding || !data) return unavailable
      return reviewLinks(data, binding.id, serially).discard(path, requestId)
    }
  }
}
