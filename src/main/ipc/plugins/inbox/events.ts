/**
 * `inbox.message-received` und `inbox.message-answered` (architecture/127): Die Inbox liest sie aus den Ständen
 * ihres Lesemodells je Inbox-Stamm (`subscribe`), nicht aus ihren Schreibern; so zählen auch Nachrichten, die ein
 * Agent über MCP oder ein Editor schrieb. Neu ist, was das Lesemodell als neu markiert (`isNew`: erschienen, nachdem
 * es seinen Stand nahm); beim Öffnen, beim Einschalten und nach einem Wechsel des Checkouts meldet sie darum nichts.
 * Archivierte Verläufe zählen nicht.
 *
 * Beantwortet ist eine Frage (`question`, `decision_request`), sobald eine neue verknüpfte Antwort (`response`,
 * `decision`, gleiche `correlationId`, an den Fragenden) erscheint; Weiterleiten und Verwerfen sind keine Antwort.
 * Mehrere offene Ordner können denselben Stamm lesen: Je Stamm meldet sie jede Nachricht und jede Frage einmal.
 *
 * `from: 'workflow'`: Die Datei der ersten Nachricht eines Gesprächs aus der Zustellung eines Workflows nennt
 * `human:owner`; erst die Zustellung kennt danach die Kennung des Gesprächs. Solange eine Zustellung läuft, wartet
 * darum jede solche Nachricht; endet sie, liest die Inbox den letzten Stand je Stamm noch einmal.
 */
import type { InboxMessage, InboxSnapshot } from '../../../../shared/agent-inbox/model'
import { INBOX_OWNER } from '../../../../shared/agent-inbox/questions'
import type { AbsolutePath } from '../../../../shared/brands'
import type { inboxPlugin } from '../../../../shared/plugins/inbox'
import type { INBOX_SENDERS } from '../../../../shared/plugins/inbox/events'
import type { PayloadOf } from '../../../../shared/contract/events'
import type { PluginScope } from '../define'

type Sender = (typeof INBOX_SENDERS)[number]
type MessageId = PayloadOf<'inbox.message-received'>['message']

/** Was je Stamm schon gemeldet ist: Nachrichten und beantwortete Fragen. */
interface Reported {
  readonly received: Set<string>
  readonly answered: Set<string>
}

const isQuestion = (message: InboxMessage): boolean =>
  message.kind === 'question' || message.kind === 'decision_request'

/** Die Frage, die `answer` beantwortet, wenn es eine verknüpfte Antwort an den Fragenden ist. */
function questionOf(answer: InboxMessage, byId: ReadonlyMap<string, InboxMessage>): InboxMessage | undefined {
  if (answer.kind !== 'response' && answer.kind !== 'decision') return undefined
  const question = answer.replyTo ? byId.get(answer.replyTo) : undefined
  if (!question || !isQuestion(question) || question.correlationId !== answer.correlationId) return undefined
  return answer.to.includes(question.from) ? question : undefined
}

export function createInboxEvents(scope: Pick<PluginScope<typeof inboxPlugin>, 'publish'>) {
  const roots = new Map<string, Reported>()
  /** Der letzte Stand je Stamm, für das Nachlesen nach einer Zustellung. */
  const latest = new Map<AbsolutePath, InboxSnapshot>()
  /** Die Gespräche, die die Zustellung eines Workflows anlegte (`agentDelivery`). */
  const workflowChats = new Set<string>()
  /** So viele Zustellungen eines Workflows laufen gerade. */
  let delivering = 0

  /** Die erste Nachricht eines Gesprächs, von `human:owner`: Sie kann aus einer Zustellung stammen. */
  const ownerOpens = (message: InboxMessage): boolean =>
    message.from === INBOX_OWNER && message.id === message.correlationId && !message.replyTo

  /** Die erste Nachricht eines Gesprächs der Zustellung kommt vom Workflow, auch wenn ihre Datei `human:owner` nennt. */
  function senderOf(message: InboxMessage): Sender {
    if (message.from.startsWith('agent:')) return 'agent'
    return ownerOpens(message) && workflowChats.has(message.threadId) ? 'workflow' : 'human'
  }

  /** Ob die Nachricht jetzt zu melden ist: neu, nicht gemeldet und nicht mehr auf eine Zustellung wartend. */
  function due(message: InboxMessage, reported: Reported): boolean {
    if (!message.isNew || message.archivedHistory || reported.received.has(message.id)) return false
    // Wartet, bis die laufende Zustellung ihr Gespräch kennt.
    return !(delivering > 0 && ownerOpens(message) && !workflowChats.has(message.threadId))
  }

  /** Meldet die Nachricht und, beantwortet sie eine Frage, einmal die Antwort. */
  function report(root: AbsolutePath, reported: Reported, message: InboxMessage, byId: Map<string, InboxMessage>) {
    reported.received.add(message.id)
    const id = message.id as MessageId
    scope.publish('inbox.message-received', { environment: root, message: id, from: senderOf(message) })
    const question = questionOf(message, byId)
    if (!question || reported.answered.has(question.id)) return
    reported.answered.add(question.id)
    scope.publish('inbox.message-answered', { environment: root, message: question.id as MessageId })
  }

  function receive(root: AbsolutePath, snapshot: InboxSnapshot): void {
    latest.set(root, snapshot)
    const reported = roots.get(root) ?? { received: new Set<string>(), answered: new Set<string>() }
    roots.set(root, reported)
    for (const thread of snapshot.threads) {
      const byId = new Map(thread.messages.map((message) => [message.id, message]))
      for (const message of thread.messages) if (due(message, reported)) report(root, reported, message, byId)
    }
  }

  return {
    receive,
    /**
     * Eine Zustellung eines Workflows beginnt; `done` mit der Kennung des angelegten Gesprächs, ohne, wenn sie
     * scheiterte. Danach liest die Inbox die letzten Stände nach, was bis dahin wartete.
     */
    workflowDelivery(): { done(threadId?: string): void } {
      delivering++
      let open = true
      return {
        done(threadId) {
          if (!open) return
          open = false
          delivering--
          if (threadId) workflowChats.add(threadId)
          for (const [root, snapshot] of latest) receive(root, snapshot)
        }
      }
    }
  }
}
