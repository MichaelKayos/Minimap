/**
 * Die Ereignisse der Agent Inbox (architecture/127): aus den Ständen ihres Lesemodells (`main/agent-inbox/index.ts`),
 * also auch für Nachrichten, die Agenten oder ein Editor schrieben, nicht aus den Schreibern der App. Die Nutzlast
 * trägt die Kennung der Nachricht und wer sie schickte, nie ihren Text. Mit `coreEvent`, weil `environment` eine
 * Marke braucht.
 */
import * as v from 'valibot'
import { inboxIdSchema } from '../../agent-inbox/model'
import { coreEvent, environment, forCallers, inGroup } from '../../contract/events/define'

/** Wer eine Nachricht schickte: ein Agent, ein Mensch oder ein Workflow (dessen Zustellung, `agentDelivery`). */
export const INBOX_SENDERS = ['agent', 'human', 'workflow'] as const

/** Die Kennung einer Nachricht, wie in ihrer Datei (`inboxIdSchema`). */
const message = v.pipe(inboxIdSchema, v.brand('InboxMessageId'))

export const inboxEvents = inGroup(
  'work',
  forCallers([
    coreEvent(
      'inbox.message-received',
      'A new message arrived in the inbox of an environment, from an agent, a human or a workflow.',
      { environment, message, from: v.picklist(INBOX_SENDERS) },
      { environment: '/projects/demo', message: '0b6f3d2e-8a41-4c5d-9e7f-1a2b3c4d5e6f', from: 'agent' }
    ),
    coreEvent(
      'inbox.message-answered',
      'A question or decision request in the inbox of an environment got its answer; message names the question.',
      { environment, message },
      { environment: '/projects/demo', message: '0b6f3d2e-8a41-4c5d-9e7f-1a2b3c4d5e6f' }
    )
  ])
)
