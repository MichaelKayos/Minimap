import type { ChatDraft } from '../../../shared/agent-inbox/chat-writes'
import type { InboxMessage } from '../../../shared/agent-inbox/model'
import type { AgentProfile } from '../../../shared/agent-profiles/model'
import type { InboxThread } from './threads'
import { INBOX_OWNER, profileOf } from './threads'

export function activeRecipients(thread: InboxThread, profiles: readonly AgentProfile[]): string[] {
  return thread.participants.filter((id) => {
    const profile = profileOf(id, profiles)
    return profile !== undefined && (profile.provider === 'mailbox' || profile.activation !== 'disabled')
  })
}

export function initialRecipients(thread: InboxThread, available: readonly string[]) {
  const last = thread.messages.findLast(
    (message) => message.to.includes('human:owner') && available.includes(message.from)
  )
  if (last) return [last.from]
  return available.length === 1 ? [...available] : []
}

/**
 * Der Text nach der Wahl eines Empfängers: Kam die Wahl über ein getipptes `@` an der Stelle `at`,
 * ersetzt `@name ` dieses Zeichen, und `caret` steht dahinter; sonst bleibt der Text, wie er ist.
 */
export function insertMention(text: string, at: number | undefined, id: string): { body: string; caret?: number } {
  if (at === undefined) return { body: text }
  const inserted = '@' + id.slice(id.indexOf(':') + 1) + ' '
  return { body: text.slice(0, at) + inserted + text.slice(at + 1), caret: at + inserted.length }
}

/** Wen das Eingabefeld vorschlägt: die aktiven Agenten (`all`), dann die anderen Menschen im Chat. */
export function recipientOptions(thread: InboxThread, all: readonly string[]): string[] {
  return [...all, ...thread.participants.filter((id) => id.startsWith('human:') && id !== INBOX_OWNER)]
}

/** Der Entwurf, solange keiner gespeichert ist: eine Nachricht an den, der zuletzt schrieb. */
export function emptyDraft(thread: InboxThread, all: readonly string[]): ChatDraft {
  return { body: '', to: initialRecipients(thread, all), kind: 'message', expectsResponse: false, references: [] }
}

/** An wen der Entwurf geht: in einer Runde an alle aktiven Agenten, sonst an die Gewählten, die es noch gibt. */
export function receiversOf(draft: ChatDraft, all: readonly string[], options: readonly string[]): string[] {
  return draft.round ? [...all] : draft.to.filter((id) => options.includes(id))
}

/**
 * Antworten auf `message` oder sie weiterleiten: eine Nachricht ohne erwartete Antwort, beim
 * Antworten an den Absender, wenn er wählbar ist; weitergeleitet ohne Empfänger, ihr Text unter dem Entwurf.
 */
export function replyPatch(
  draft: ChatDraft,
  message: InboxMessage,
  options: readonly string[],
  forward: boolean
): Partial<ChatDraft> {
  const target = options.includes(message.from) ? [message.from] : []
  return {
    replyTo: message.id,
    expectsResponse: false,
    continuation: 'none',
    kind: 'message',
    to: forward ? [] : target,
    round: false,
    body: forward ? [draft.body, message.body].filter(Boolean).join('\n\n') : draft.body
  }
}

/**
 * Die Art einer Nachricht wechseln: Eine schlichte Nachricht erwartet keine Antwort und setzt die
 * Fortsetzung zurück, im Eingabefeld eines Chats wie im Dialog „Neuer Chat“ (infrastructure/27, Nutzer).
 */
export function kindPatch<Kind extends ChatDraft['kind']>(
  kind: Kind
): { kind: Kind; expectsResponse?: false; continuation?: 'none' } {
  return kind === 'message' ? { kind, expectsResponse: false, continuation: 'none' } : { kind }
}
