/**
 * Fakes der Gespräche der Prüfung (erweiterungen/27) im Modell des Workflows, ohne Dateien der Inbox: Bauer für
 * Nachrichten und UUIDs (dieselben Werte wie `inbox-snapshot.ts`) und eine Umsetzung der Fähigkeit `review-threads`
 * im Speicher für Haupt und Fenster.
 */
import type { AbsolutePath } from '@src/shared/brands'
import type { ImplOf } from '@src/shared/capabilities'
import type { ReviewLink, ReviewMessage, ReviewThread } from '@src/shared/workflow/review-thread'

export const uid = (number: number): string => '00000000-0000-4000-8000-' + String(number).padStart(12, '0')
const threadId = uid(900)

/** Eine Nachricht wie `message` aus `inbox-snapshot.ts`, mit denselben Feldern und Werten. */
export function message(number: number, patch: Partial<ReviewMessage> = {}): ReviewMessage {
  return {
    id: uid(number),
    threadId,
    from: 'human:owner',
    kind: 'question',
    createdAt: '2026-12-11T00:00:00Z',
    replyTo: null,
    references: [],
    to: ['agent:architekt'],
    correlationId: uid(number),
    body: 'Bitte nachsehen.',
    fingerprint: uid(number),
    expectsResponse: true,
    isNew: true,
    ...patch
  }
}

type MainThreads = ImplOf<'review-threads', 'main'>

interface FakeMain {
  root?: AbsolutePath
  id?: string
  /** Antwort von `root` statt der Wurzel. */
  reason?: 'none' | 'unresolved' | 'unavailable'
  links?: readonly { path: string; link: ReviewLink }[] | 'unavailable'
  /** Je Chat seine Nachrichten; fehlt ein Chat, antwortet `messages` mit `null`. */
  messages?: Readonly<Record<string, readonly ReviewMessage[]>>
}

/** Die Haupt-Seite der Fähigkeit im Speicher. */
export function fakeReviewThreads(given: FakeMain = {}): MainThreads {
  const { root = '/test' as AbsolutePath, id = uid(1), reason, links = [], messages = {} } = given
  return {
    root: async () => (reason ? { reason } : { value: { root, id } }),
    links: async () => (links === 'unavailable' ? { reason: 'unavailable' } : { value: [...links] }),
    messages: async ({ chatId }) => ({ value: messages[chatId] ? [...messages[chatId]] : null })
  }
}

type RendererThreads = ImplOf<'review-threads', 'renderer'>

/** Ein Probe-Anbieter für das Fenster: Gespräche je Ticket, Chats je ID; jede Methode lässt sich überschreiben. */
export function fakeRendererReviewThreads(
  threads: Map<string, ReviewThread> = new Map(),
  chats: Map<string, { messages: ReviewMessage[]; participants?: string[] }> = new Map(),
  patch: Partial<RendererThreads> = {}
): RendererThreads {
  return {
    chat: ({ chatId }) => ({ value: chats.get(chatId) ?? null }),
    recipients: () => ({ value: [{ id: 'tester', name: 'Tester' }] }),
    name: ({ participant }) => ({ value: participant }),
    state: () => ({ value: { loaded: true, unavailable: false } }),
    list: async () => ({ value: [...threads.values()] }),
    read: async ({ path }) => ({ value: threads.get(path) ?? null }),
    ask: async () => ({ reason: 'refused' }),
    discard: async () => ({ value: true }),
    deliveries: {},
    ...patch
  }
}
