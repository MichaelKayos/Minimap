import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { activityNotice, toolOutputsOf, toolPathOf } from '@src/renderer/src/sessions/native-activity'

// Was ein Ereignis im Verlauf einer nativen Session als Hinweis sagt (infrastructure/27).

const messages = messagesFor('de')
const words = messages.nativeChat
const event = (fields: object) => ({ sessionId: 's', runId: 'r', sequence: 2, ...fields }) as NativeEvent
const notice = (fields: object, context = {}) => activityNotice(event(fields), messages, context)

describe('Hinweis zu einem Ereignis', () => {
  it('nennt die Frage und die Entscheidung dazu', () => {
    expect(notice({ kind: 'requested', request: { subject: 'Datei schreiben?' } })).toBe('Datei schreiben?')
    expect(notice({ kind: 'resolved', decision: 'approve' })).toBe(messages.nativeOptions.accepted)
    expect(notice({ kind: 'resolved', decision: 'approve-session' })).toBe('Für diese Session erlaubt')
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

  it('nennt die Enden eines Laufs der eigenen Schleife als Wort (ollama-integration/06)', () => {
    const failed = (reason: string) => notice({ kind: 'failed', reason, reusable: true }, { provider: 'ollama' })
    expect(failed('step-limit')).toBe('Schrittgrenze erreicht')
    expect(failed('context-full')).toBe('Kontext voll')
    expect(failed('server-crashed')).toBe('Ollama abgestürzt (vermutlich zu wenig Speicher)')
    const english = messagesFor('en')
    expect(activityNotice(event({ kind: 'failed', reason: 'step-limit', reusable: true }), english, {})).toBe(
      'Step limit reached'
    )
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

type Tool = Parameters<typeof toolPathOf>[0]
const tool = (fields: object) => ({ action: 'file', ...fields }) as Tool

describe('Datei und Ausgaben eines Werkzeugs', () => {
  it('öffnet nur eine Datei innerhalb der Umgebung, die nicht gelöscht ist', () => {
    const file = tool({ target: 'src/a.ts', cwd: '/projekt' })
    expect(toolPathOf(file, '/projekt', 'posix')).toBe('src/a.ts')
    expect(toolPathOf(tool({ target: '/projekt/b.ts', cwd: '/projekt' }), '/projekt', 'posix')).toBe('b.ts')
    expect(toolPathOf(tool({ action: 'command', previewPath: 'c.ts', cwd: '/projekt' }), '/projekt', 'posix')).toBe(
      'c.ts'
    )
    expect(toolPathOf(file, undefined, 'posix')).toBeUndefined()
    expect(toolPathOf(tool({ target: 'src/a.ts' }), '/projekt', 'posix')).toBeUndefined()
    expect(toolPathOf(tool({ ...file, change: 'deleted' }), '/projekt', 'posix')).toBeUndefined()
    expect(toolPathOf(tool({ action: 'command', cwd: '/projekt' }), '/projekt', 'posix')).toBeUndefined()
    expect(toolPathOf(undefined, '/projekt', 'posix')).toBeUndefined()
  })

  it('nennt Ausgabe und Diff nur, wenn sie da sind, in dieser Reihenfolge', () => {
    const both = tool({ output: { text: 'ok' }, diff: { text: '@@' } })
    expect(toolOutputsOf(both, 'Diff kopieren')).toEqual([
      { part: 'output', props: { text: 'ok' } },
      { part: 'diff', props: { text: '@@', label: 'Diff kopieren' } }
    ])
    expect(toolOutputsOf(tool({ output: { text: '' } }), 'x')).toEqual([])
    expect(toolOutputsOf(undefined, 'x')).toEqual([])
  })
})
