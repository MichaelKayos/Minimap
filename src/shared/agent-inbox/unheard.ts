/**
 * Nachrichten des Nutzers, zu denen von selbst kein Auftrag mehr entsteht (remote-control/504): Sie stehen in einer
 * Unterhaltung im ersten Format, und das Lesemodell fand sie schon vor, etwa nach einem Neustart. Sie beginnen nicht
 * unbemerkt; der Chat sagt es und bietet den Start an. Im zweiten Format gleicht die Zustellung alles Offene selbst ab.
 */
import type { Delivery } from './delivery'
import type { InboxMessage, InboxSnapshot } from './model'
import { INBOX_OWNER } from './questions'

type Inbox = Pick<InboxSnapshot, 'checkout' | 'threads' | 'profiles'>

const rests = ({ isNew, archivedHistory, schemaVersion, from, expectsResponse }: InboxMessage): boolean =>
  !isNew && !archivedHistory && schemaVersion !== 2 && from === INBOX_OWNER && expectsResponse

/** Die Agenten des Projekts, auf deren Start diese Nachricht wartet; leer, wenn sie etwas auslöste oder überholt ist. */
export function unheardBy(
  { checkout, threads, profiles }: Inbox,
  id: string,
  deliveries: readonly Pick<Delivery, 'messageId'>[]
): string[] {
  const thread = threads.find(({ messages }) => messages.at(-1)?.id === id)
  const message = thread?.messages.at(-1)
  // Steht der Checkout nicht fest, gilt für einen Moment nichts als neu.
  if (checkout === undefined || thread?.lifecycle !== 'open' || !message || !rests(message)) return []
  if (deliveries.some(({ messageId }) => messageId === id)) return []
  const runs = (address: string) =>
    profiles.some((profile) => `agent:${profile.id}` === address && profile.provider !== 'mailbox')
  return message.to.filter(runs)
}
