import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { activityNotice } from '@src/renderer/src/sessions/native-activity'

// Was ein Ereignis im Verlauf einer nativen Session als Hinweis sagt (infrastructure/27).

const messages = messagesFor('de')
const words = messages.nativeChat
const event = (fields: object) => ({ sessionId: 's', runId: 'r', sequence: 2, ...fields }) as NativeEvent
const notice = (fields: object, context = {}) => activityNotice(event(fields), messages, context)

describe('Hinweis zu einem Ereignis', () => {
  it('nennt die Frage und die Entscheidung dazu', () => {
    expect(notice({ kind: 'requested', request: { subject: 'Datei schreiben?' } })).toBe('Datei schreiben?')
    expect(notice({ kind: 'resolved', decision: 'approve' })).toBe(messages.nativeOptions.accepted)
    expect(notice({ kind: 'resolved', decision: 'deny' })).toBe(messages.nativeOptions.rejected)
    expect(notice({ kind: 'resolved', decision: 'reply' })).toBe(messages.nativeOptions.answered)
    expect(notice({ kind: 'resolved', decision: 'unknown' })).toBe(messages.nativeOptions.resolved)
  })

  it('sagt eine unbekannte Nachricht und den Verlust der Verbindung', () => {
    expect(notice({ kind: 'unknown-message', interactive: false })).toBe(words.unknown)
    expect(notice({ kind: 'connection-lost' })).toBe(words.lost)
  })

  it('markiert eine Verdichtung im Verlauf mit ihrem Ausgang (Ticket 71)', () => {
    expect(notice({ kind: 'compacted', outcome: 'completed' })).toBe('Verdichtet')
    expect(notice({ kind: 'compacted', outcome: 'interrupted' })).toBe('Verdichtung abgebrochen')
  })

  it('gibt bei einem Fehler den Rat des Anbieters, ohne Rat das Wort für den Fehler', () => {
    expect(notice({ kind: 'failed', reason: 'expired', reusable: true }, { provider: 'claude' })).toBe(
      words.claudeExpired
    )
    expect(notice({ kind: 'failed', reason: 'expired', reusable: true }, { provider: 'codex' })).toBe(
      messages.sessionDialogs.newSession.native.expired
    )
    expect(notice({ kind: 'failed', reason: 'offline', reusable: true })).toBe(words.failed)
  })

  it('beendet einen Lauf mit Fehlern unterwegs, wieder gefangen oder schlicht', () => {
    expect(notice({ kind: 'completed' }, { hadFailure: true, recovered: true })).toBe(words.completedWithErrors)
    expect(notice({ kind: 'completed' }, { recovered: true })).toBe(messages.nativeExecution.recovered)
    expect(notice({ kind: 'completed' })).toBe(words.completed)
    expect(notice({ kind: 'interrupted' })).toBe(words.interrupted)
    expect(notice({ kind: 'closed' })).toBe(words.closed)
    expect(notice({ kind: 'started' })).toBe('')
  })
})
