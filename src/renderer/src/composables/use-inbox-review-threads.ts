/**
 * Die Inbox bietet dem Prüfchat des Workflows die Gespräche der Prüfung an (Fähigkeit `review-threads`, Fenster,
 * erweiterungen/27): Lesen reaktiv aus ihrem Store, Liste, Gespräch, Rückfrage und Verwerfen über ihre Kanäle
 * (`inbox.review-thread(s)`; `inbox.ask-review`, `inbox.discard-review` über ihren Store `inbox-review`). Die
 * Komponente `deliveries` (Zustellungen einer Nachricht) setzt der Renderer-Teil dazu. Der Store wird in jeder Methode
 * geholt; ein Kanal, der wirft (Inbox aus), antwortet `unavailable`.
 */
import type { ImplOf } from '../../../shared/capabilities'
import { SHIPPED_AGENT_ID } from '../../../shared/agent-profiles/shipped-agent'
import { nameOf } from '../agent-inbox/threads'
import { api } from '../app/api'
import { useInboxStore } from '../stores/inbox'
import { useInboxReviewStore } from '../stores/inbox-review'
import { m } from './use-i18n'

const unavailable = { reason: 'unavailable' } as const
const refusals = new Set(['unavailable', 'changed'])

export const inboxReviewThreads: Omit<ImplOf<'review-threads', 'renderer'>, 'deliveries'> = {
  chat({ chatId }) {
    const chat = useInboxStore().snapshot.threads.find((item) => item.id === chatId)
    return { value: chat ? { messages: chat.messages, participants: chat.participants } : null }
  },
  recipients({ participants }) {
    const allowed = useInboxStore().recipients.filter(
      // Der mitgelieferte Agent kennt keine Prüfung: Seine Gedanken bekommen den Bezug zum Ticket nicht.
      (profile) =>
        profile.id !== SHIPPED_AGENT_ID &&
        (profile.activation !== 'disabled' || profile.provider === 'mailbox') &&
        (!participants || participants.includes('agent:' + profile.id))
    )
    return { value: allowed.map(({ id, name }) => ({ id, name })) }
  },
  name({ participant }) {
    return { value: nameOf(participant, useInboxStore().recipients, m().inbox.owner) }
  },
  state() {
    const { loaded, unavailable: failed } = useInboxStore()
    return { value: { loaded, unavailable: failed } }
  },
  async list() {
    const data = await api.inbox.reviewThreads().catch(() => undefined)
    return data && 'threads' in data ? { value: data.threads } : unavailable
  },
  async read(query) {
    const result = await api.inbox.reviewThread(query).catch(() => undefined)
    if (!result || ('reason' in result && result.reason === 'unavailable')) return unavailable
    return { value: 'thread' in result ? result.thread : null }
  },
  async ask(question) {
    const reply = await useInboxReviewStore().ask(question)
    if (!reply) return unavailable
    if ('reason' in reply)
      return { reason: refusals.has(reply.reason) ? (reply.reason as 'unavailable' | 'changed') : 'refused' }
    return { value: { id: reply.id } }
  },
  async discard(input) {
    const reply = await useInboxReviewStore().discard(input)
    if (!reply) return unavailable
    if ('reason' in reply) return { reason: reply.reason === 'changed' ? 'changed' : 'unavailable' }
    return { value: true }
  }
}
