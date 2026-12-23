// native-agent-sessions/47: Eine Interaktion im Chat handelt nur gebunden an ihre ID und gezeigte Fassung, und eine
// Rückfrage trägt nur die ausdrücklich freigegebenen Felder in die Session.
import { describe, expect, it } from 'vitest'
import { askMessage, bindInChat, chatItems, kindOf, requestMessage } from '@src/renderer/src/interactions/chat-binding'
import type { FrameItem } from '@src/shared/interactions/frame'
import { messagesFor } from '@src/shared/i18n'
import { sid } from '@tests/fakes/session-id'

const question = {
  id: 'nav',
  text: 'Welche Navigation?',
  options: [
    { id: 'side', label: 'Seitenleiste' },
    { id: 'top', label: 'Kopfleiste' }
  ]
}
const session = sid('s1')
const item = (id: string, parts: Partial<FrameItem> = {}): FrameItem => ({
  interactionId: id,
  version: 2,
  title: 'Navigation',
  sessionId: session,
  state: 'pending',
  question,
  ...parts
})
const target = { sessionId: session, interactionId: 'i1', version: 2 }
const words = messagesFor('de').interactions.chat

describe('Bindung einer Aktion im Chat', () => {
  it('bindet die gezeigte Fassung derselben Interaktion wie in der Übersicht', () => {
    expect(bindInChat(item('i1'), target, 'free', 'answer')).toEqual({ interactionId: 'i1', version: 2 })
    // Eine Antwort an die Interaktion geht über den Hauptprozess, auch während eines Auftrags.
    expect(bindInChat(item('i1'), target, 'running', 'answer')).toEqual({ interactionId: 'i1', version: 2 })
  })

  it('weist eine veraltete Bindung ab, wenn inzwischen eine neuere Fassung gilt', () => {
    expect(bindInChat(item('i1', { version: 3 }), target, 'free', 'answer')).toEqual({ reason: 'stale' })
    expect(bindInChat(item('i1', { version: 3 }), target, 'free', 'ask')).toEqual({ reason: 'stale' })
  })

  it('lässt einen Beobachter und eine getrennte Verbindung nichts auslösen', () => {
    expect(bindInChat(item('i1'), target, 'observing', 'answer')).toEqual({ reason: 'observing' })
    expect(bindInChat(item('i1'), target, 'disconnected', 'ask')).toEqual({ reason: 'disconnected' })
  })

  it('legt eine Rückfrage während eines Auftrags nicht in die Warteschlange', () => {
    expect(bindInChat(item('i1'), target, 'running', 'ask')).toEqual({ reason: 'running' })
    expect(bindInChat(item('i1'), target, 'ended', 'ask')).toEqual({ reason: 'ended' })
  })

  it('handelt nie für eine Interaktion einer anderen Session, eine fehlende oder eine abgeschlossene', () => {
    expect(bindInChat(item('i1', { sessionId: sid('s2') }), target, 'free', 'answer')).toEqual({
      reason: 'other-session'
    })
    expect(bindInChat(undefined, target, 'free', 'answer')).toEqual({ reason: 'missing' })
    expect(bindInChat(item('i1', { state: 'answered' }), target, 'free', 'answer')).toEqual({ reason: 'final' })
  })

  it('hält zwei gleichzeitig offene Seiten getrennt: jede bindet nur ihre eigene ID', () => {
    const first = item('i1')
    const second = item('i2', { version: 5, title: 'Quiz', purpose: 'quiz' })
    expect(bindInChat(second, { ...target, interactionId: 'i2', version: 5 }, 'free', 'answer')).toEqual({
      interactionId: 'i2',
      version: 5
    })
    // Die Bindung der ersten Seite trifft die zweite nie, auch nicht mit deren Fassung.
    expect(bindInChat(second, target, 'free', 'answer')).toEqual({ reason: 'missing' })
    expect(bindInChat(first, target, 'free', 'answer')).toEqual({ interactionId: 'i1', version: 2 })
  })
})

describe('Freigegebene Felder einer Rückfrage', () => {
  it('nennt nur Name, ID, Fassung, Frage und den eigenen Text', () => {
    const text = askMessage(words, item('i1'), 'Gilt das auch mobil?')
    expect(text).toContain('Navigation')
    expect(text).toContain('i1')
    expect(text).toContain('2')
    expect(text).toContain('Welche Navigation?')
    expect(text).toContain('Gilt das auch mobil?')
  })

  it('lässt lokale Auswahl, eigenen Antwortentwurf, gesendete Antwort und Optionen weg', () => {
    const secret = item('i1', {
      draft: 'top',
      sent: { kind: 'custom_answer', text: 'Privat', delivery: 'stored' },
      proposal: { action: 'export', data: { secret: 'x' } }
    })
    const text = askMessage(words, secret, 'Warum?')
    for (const hidden of ['top', 'Kopfleiste', 'Seitenleiste', 'Privat', 'export', 'secret'])
      expect(text).not.toContain(hidden)
  })

  it('bittet um eine interaktive Darstellung der aktuellen Interaktion oder der letzten Antwort', () => {
    expect(requestMessage(words, item('i1'))).toContain('Navigation')
    expect(requestMessage(words, undefined)).toBe(words.requestLatest)
  })
})

describe('Interaktionen einer Session im Chat', () => {
  it('zeigt jede Interaktion einmal: ohne die schon im Verlauf verankerten und ohne fremde Sessions', () => {
    const items = [item('i1'), item('i2'), item('i3', { sessionId: sid('s2') }), item('i4', { state: 'closed' })]
    expect(chatItems(items, session, new Set(['i2'])).map((one) => one.interactionId)).toEqual(['i1'])
  })

  it('lässt eine erledigte Interaktion am Ende weg, eine mit ausstehender Zustellung nicht', () => {
    const delivered = item('d', {
      state: 'answered',
      sent: { kind: 'answer', optionId: 'side', delivery: 'delivered' }
    })
    const stored = item('s', { state: 'answered', sent: { kind: 'answer', optionId: 'side', delivery: 'stored' } })
    const declined = item('x', { state: 'declined', sent: { kind: 'declined', delivery: 'delivered' } })
    expect(chatItems([delivered, stored, declined], session, new Set()).map((one) => one.interactionId)).toEqual(['s'])
  })

  it('nennt die Art aus dem Zweck', () => {
    expect(kindOf(item('i1'))).toBe('decision')
    expect(kindOf(item('i1', { purpose: 'quiz' }))).toBe('quiz')
    expect(kindOf(item('i1', { purpose: 'report' }))).toBe('report')
  })
})
