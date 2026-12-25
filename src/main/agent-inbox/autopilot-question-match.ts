/**
 * Gehört eine Nachricht der Inbox zur Rückfrage eines bekannten Autopilot-Laufs (agent-inbox/13)? Was dem Lauf seine
 * Session gibt, steht nur im gespeicherten Lauf: Eine Nachricht der Version 2 nennt keine, eine der Version 1 muss
 * dieselbe nennen. Eine Antwort zählt nur mit dem Beleg, den Minimap vor dem Veröffentlichen gespeichert hat.
 */
import type { InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import { INBOX_OWNER, openQuestions } from '../../shared/agent-inbox/questions'
import type { AutopilotQuestionRun } from '../ports/autopilot-questions'

export function matchesQuestion(run: AutopilotQuestionRun, snapshot: InboxSnapshot, question: InboxMessage): boolean {
  const claimed = [question.threadId, question.id, question.from]
  const owned = [run.threadId, run.questionId, run.actor]
  return (
    owned.every((value, index) => value === claimed[index]) &&
    (run.checkout === null || run.checkout === snapshot.checkout) &&
    (question.sessionId === undefined || question.sessionId === run.sessionId) &&
    requestedBy(run, question)
  )
}

function requestedBy(run: AutopilotQuestionRun, question: InboxMessage): boolean {
  return (
    run.actor !== INBOX_OWNER &&
    question.to.includes(INBOX_OWNER) &&
    question.kind === 'question' &&
    Date.parse(question.createdAt) >= run.startedAt &&
    question.references.some((reference) => reference.kind === 'ticket' && reference.path === run.ticket)
  )
}

/** Die Nummer vergibt bei Version 2 erst die Veröffentlichung; dort bindet der Text die Antwort an den Beleg. */
function publishedAnswer(messages: readonly InboxMessage[], run: AutopilotQuestionRun, question: InboxMessage) {
  const { answer, actor } = run
  return (
    !!answer &&
    messages.some(
      (message) =>
        (message.schemaVersion === 2 || message.id === answer.id) &&
        message.body.trim() === answer.body.trim() &&
        actorAnswered(message, question, actor)
    )
  )
}

function actorAnswered(message: InboxMessage, question: InboxMessage, actor: string): boolean {
  return (
    message.from === INBOX_OWNER &&
    message.questionAction === 'answer' &&
    message.kind === 'response' &&
    message.replyTo === question.id &&
    message.correlationId === question.correlationId &&
    message.to.includes(actor)
  )
}

/**
 * Wie es um die Frage des Laufs steht: `answered` mit belegter Antwort, `closed` ohne (geschlossen, weitergegeben,
 * archiviert oder von anderswo beantwortet), sonst `open`. `undefined`: Der Stand kennt sie nicht, oder sie passt nicht.
 */
export function questionState(
  run: AutopilotQuestionRun,
  snapshot: InboxSnapshot
): 'open' | 'answered' | 'closed' | undefined {
  const thread = snapshot.threads.find(({ id }) => id === run.threadId)
  const question = thread?.messages.find(({ id }) => id === run.questionId)
  if (!thread || !question || !matchesQuestion(run, snapshot, question)) return undefined
  if (publishedAnswer(thread.messages, run, question)) return 'answered'
  const open = thread.lifecycle === 'open' && openQuestions(thread.messages).some(({ id }) => id === question.id)
  return open ? 'open' : 'closed'
}

/**
 * Fehlt die Frage des Laufs in einer vollständigen Lesung? Nur eine solche nennt `checkout`. Kennt die Lesung die
 * Unterhaltung, aber kann sie nicht lesen, fehlt sie nicht.
 */
export function missingFrom(run: AutopilotQuestionRun, snapshot: InboxSnapshot): boolean {
  if (snapshot.checkout === undefined || snapshot.diagnostics.some(({ entry }) => entry.includes(run.threadId)))
    return false
  const thread = snapshot.threads.find(({ id }) => id === run.threadId)
  return !thread?.messages.some(({ id }) => id === run.questionId)
}
