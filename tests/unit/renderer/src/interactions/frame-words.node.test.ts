// Ticket 04: Statuswort, Reihenfolge, Antwortvorschau und technische Daten einer Frage, Wort zu einem gescheiterten Versand.
import { describe, expect, it } from 'vitest'
import {
  awaitsUser,
  byUrgency,
  previewOf,
  problemWordOf,
  shownOptionOf,
  statusWordOf,
  technicalOf
} from '@src/renderer/src/interactions/frame-words'
import { interactions as words } from '@src/shared/i18n/de/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { sid } from '@tests/fakes/session-id'

const item: FrameItem = {
  interactionId: 'i1',
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  question: {
    id: 'q',
    options: [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' }
    ]
  }
}
const stored: FrameItem = {
  ...item,
  interactionId: 'i2',
  state: 'answered',
  sent: { kind: 'answer', optionId: 'a', delivery: 'stored' }
}
const delivered: FrameItem = { ...stored, interactionId: 'i3', sent: { kind: 'declined', delivery: 'delivered' } }

describe('statusWordOf', () => {
  it('nennt den Zustand einer Frage ohne gesendete Antwort', () => {
    expect(statusWordOf(item, words)).toBe('Offen')
  })

  it('nennt die Zustellung einer gesendeten Antwort', () => {
    expect(statusWordOf(stored, words)).toBe('Gespeichert')
  })

  it('nennt eine abgelaufene Frage immer „Abgelaufen“, auch mit gesendeter Antwort', () => {
    const expired: FrameItem = { ...item, state: 'expired', sent: { kind: 'declined', delivery: 'delivered' } }
    expect(statusWordOf(expired, words)).toBe('Abgelaufen')
  })
})

describe('awaitsUser', () => {
  it('zählt nur offene Fragen ohne abgegebene Antwort', () => {
    expect(awaitsUser(item)).toBe(true)
    expect(awaitsUser(stored)).toBe(false)
    expect(awaitsUser({ ...item, sent: { kind: 'custom_answer', text: 'x', delivery: 'stored' } })).toBe(false)
    expect(awaitsUser({ ...item, state: 'expired' })).toBe(false)
  })
})

describe('byUrgency', () => {
  it('stellt offene Fragen vor gespeicherte, gespeicherte vor erledigte, sonst in alter Reihenfolge', () => {
    const second: FrameItem = { ...item, interactionId: 'i4' }
    const sorted = [delivered, stored, item, second].sort(byUrgency)
    expect(sorted.map((each) => each.interactionId)).toEqual(['i1', 'i4', 'i2', 'i3'])
  })
})

describe('previewOf', () => {
  it('zeigt bei offener Frage die lokale Auswahl, ohne sie „Keine Auswahl“', () => {
    expect(previewOf({ ...item, draft: 'b' }, words)).toEqual({ test: 'draft', text: 'B' })
    expect(previewOf(item, words)).toEqual({ test: 'draft', text: 'Keine Auswahl' })
  })

  it('zeigt eine gesendete Antwort mit ihrer Zustellung', () => {
    expect(previewOf(stored, words)).toEqual({ test: 'sent-answer', text: 'A · Gespeichert' })
    expect(previewOf(delivered, words)).toEqual({ test: 'sent-answer', text: 'Abgelehnt · Zugestellt' })
  })

  it('ersetzt beim Schreiben die strukturierte Auswahl durch den eigenen Text', () => {
    expect(previewOf({ ...item, draft: 'b' }, words, '  Beides  ')).toEqual({ test: 'own', text: 'Beides' })
    expect(previewOf({ ...item, draft: 'b' }, words, ' ')).toEqual({ test: 'own', text: 'Keine Auswahl' })
  })
})

describe('technicalOf', () => {
  it('zeigt die Daten, die Senden schicken würde, oder beim Schreiben die eigene Antwort', () => {
    expect(JSON.parse(technicalOf({ ...item, draft: 'b' }) ?? '')).toEqual({
      kind: 'answer',
      version: 1,
      payload: { q: 'b' }
    })
    expect(JSON.parse(technicalOf({ ...item, draft: 'b' }, ' Beides ') ?? '')).toEqual({
      kind: 'custom_answer',
      version: 1,
      payload: { text: 'Beides' }
    })
  })

  it('hat ohne Auswahl und ohne eigenen Text nichts zu zeigen', () => {
    expect(technicalOf(item)).toBeUndefined()
    expect(technicalOf({ ...item, draft: 'b' }, '  ')).toBeUndefined()
  })
})

describe('problemWordOf', () => {
  it.each([
    ['expired', 'Nicht gesendet · Abgelaufen'],
    ['conflict', 'Nicht gesendet · Veraltet'],
    ['unauthorized', 'Nicht gesendet · In anderem Fenster'],
    ['limit_exceeded', 'Nicht gesendet · Höchstzahl erreicht'],
    ['unavailable', 'Nicht gesendet'],
    ['busy', 'Nicht gesendet']
  ] as const)('übersetzt den Grund %s', (reason, word) => {
    expect(problemWordOf(reason, words)).toBe(word)
  })

  it('nennt bei einer gescheiterten Anfrage den Satz des Fehlers', () => {
    expect(problemWordOf({ kind: 'unexpected', message: 'Etwas ging schief.' }, words)).toBe(
      'Nicht gesendet · Etwas ging schief.'
    )
  })
})

describe('shownOptionOf', () => {
  it('zeigt offen den Entwurf, nach dem Senden die gesendete Option', () => {
    expect(shownOptionOf({ ...item, draft: 'b' })).toBe('b')
    expect(shownOptionOf(stored)).toBe('a')
    expect(shownOptionOf({ ...stored, draft: 'b' })).toBe('a')
  })

  it('zeigt nach Ablehnung oder eigener Antwort keine Option, ohne Antwort weiter den Entwurf', () => {
    expect(shownOptionOf({ ...delivered, draft: 'b' })).toBeUndefined()
    expect(shownOptionOf({ ...stored, sent: { kind: 'custom_answer', text: 'Später', delivery: 'stored' } })).toBe(
      undefined
    )
    expect(shownOptionOf({ ...item, state: 'expired', draft: 'b' })).toBe('b')
  })

  it('lässt bei offener Frage einen neuen Entwurf vor der gesendeten Option stehen', () => {
    const resent: FrameItem = { ...stored, state: 'pending' }
    expect(shownOptionOf(resent)).toBe('a')
    expect(shownOptionOf({ ...resent, draft: 'b' })).toBe('b')
  })
})
