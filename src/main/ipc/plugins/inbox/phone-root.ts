/** Stamm und Stand der Inbox für Leser außerhalb eines Fensters: `inbox-chats` und `agent-profiles`. */
import { SHIPPED_AGENT_ID, SHIPPED_AGENT_NAME } from '../../../../shared/agent-profiles/shipped-agent'
import type { InboxSnapshot } from '../../../../shared/agent-inbox/model'
import type { AbsolutePath } from '../../../../shared/brands'
import type { InboxContact } from '../../../../shared/inbox-view'
import type { InboxCoordinator, InboxReadModel } from '../../../agent-inbox'

export interface InboxSources {
  coordinator: Pick<InboxCoordinator, 'resolve' | 'writable' | 'publish' | 'run'> | undefined
  model: Pick<InboxReadModel, 'subscribe' | 'reminders'>
}

export const unavailable = { reason: 'unavailable' } as const

/** Der Stamm der Inbox zum Ordner `context` mit ihrem Stand von der Platte. */
export async function openInbox({ coordinator, model }: InboxSources, context: AbsolutePath) {
  const found = await coordinator?.resolve(context)
  if (!found || 'reason' in found) return
  const { id, root } = found.value
  const reader = model.subscribe(root, () => {})
  try {
    return { id, root, snapshot: await reader.read() }
  } finally {
    reader.dispose()
  }
}

/** An wen ein Mensch schreiben kann: die Agenten des Projekts, die etwas annehmen, und der mitgelieferte. */
export function contactsOf({ profiles }: InboxSnapshot): InboxContact[] {
  const own = profiles
    .filter(({ activation, provider }) => provider === 'mailbox' || activation !== 'disabled')
    .map(({ id, name }) => ({ address: `agent:${id}`, name }))
  if (profiles.some(({ id }) => id === SHIPPED_AGENT_ID)) return own
  return [{ address: `agent:${SHIPPED_AGENT_ID}`, name: SHIPPED_AGENT_NAME }, ...own]
}
