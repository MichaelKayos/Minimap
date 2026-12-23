// Ticket 18: Ziele zum Markieren, Namen der Orte, Gruppen der Liste, freigebbare Live-Felder, der Grund der
// Kommunikationsleiste und die Texte an die Session. Eine Rückfrage mit Fundstelle trägt nie andere lokale Antworten.
import compose from '@fixtures/agent-driven-interactions/quick/compose.json'
import { describe, expect, it } from 'vitest'
import {
  anchorLabel,
  barRefusal,
  liveFieldLabels,
  markerGroups,
  markTargetsOf,
  pointOnImage,
  pointPercent,
  reviseMessage
} from '@src/renderer/src/interactions/feedback-view'
import { askMessage } from '@src/renderer/src/interactions/chat-binding'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeNode } from '@src/shared/interactions/quick/compose-tree'
import { messagesFor } from '@src/shared/i18n'
import { sid } from '@tests/fakes/session-id'

const session = sid('s1')
const item = (parts: Partial<FrameItem> = {}): FrameItem => ({
  interactionId: 'i1',
  version: 2,
  title: 'Navigation',
  sessionId: session,
  state: 'pending',
  block: 'choice',
  question: {
    id: 'optionId',
    text: 'Welche Navigation?',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  },
  ...parts
})
const words = messagesFor('de').interactions
const tree = compose.example.content.children as unknown as ComposeNode[]

describe('Ziele zum Markieren', () => {
  it('bietet die Optionen eines Bausteins an', () => {
    expect(markTargetsOf(item())).toEqual([
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ])
  })

  it('bietet Blätter und Schritte eines Compose-Baums an', () => {
    const targets = markTargetsOf(item({ block: 'compose', compose: tree }))
    expect(targets.map((target) => target.id)).toEqual(expect.arrayContaining(['track', 'platforms', 'order']))
  })

  it('bietet auf einer Custom-Seite keine Abschnitte an', () => {
    const { block: _block, ...custom } = item()
    expect(markTargetsOf(custom)).toEqual([])
  })
})

describe('Name eines Orts', () => {
  const targets = markTargetsOf(item())
  it('nennt Abschnitt, ganze Seite, Stelle und Zeile', () => {
    expect(anchorLabel({ kind: 'section', sectionId: 'side' }, targets, words.feedback)).toBe('Seitenleiste')
    expect(anchorLabel({ kind: 'section', sectionId: 'weg' }, targets, words.feedback)).toBe('weg')
    expect(anchorLabel({ kind: 'page' }, targets, words.feedback)).toBe('Ganze Seite')
    expect(anchorLabel({ kind: 'point', x: 4, y: 9, width: 10, height: 10 }, targets, words.feedback)).toBe(
      'Stelle 4, 9'
    )
    expect(anchorLabel({ kind: 'row', anchor: 'daten/z1' }, targets, words.feedback)).toBe('daten/z1')
  })
})

describe('Gruppen der Markierungen', () => {
  it('trennt verwaiste von denen an ihrem Ziel, die neuesten zuerst', () => {
    const marked = item({
      annotations: [
        { eventId: 'e1', version: 1, anchor: { kind: 'section', sectionId: 'alt' }, comment: 'a', orphaned: true },
        { eventId: 'e2', version: 1, anchor: { kind: 'page' }, comment: 'b' },
        { eventId: 'e3', version: 2, anchor: { kind: 'section', sectionId: 'side' }, comment: 'c' }
      ]
    })
    const groups = markerGroups(marked)
    expect(groups.placed.map((one) => one.eventId)).toEqual(['e3', 'e2'])
    expect(groups.orphaned.map((one) => one.eventId)).toEqual(['e1'])
  })
})

describe('Live-Felder', () => {
  it('nennt die Auswahl einer Frage und die Blätter eines Baums mit Beschriftung', () => {
    expect(liveFieldLabels(item(), 'Auswahl')).toEqual([{ id: 'optionId', label: 'Welche Navigation?' }])
    const leaves = liveFieldLabels(item({ block: 'compose', compose: tree }), 'Auswahl')
    expect(leaves[0]).toEqual({ id: 'track', label: 'Welcher Kanal?' })
  })

  it('bietet in Quiz, Bericht und beantworteter Frage nichts an', () => {
    expect(liveFieldLabels(item({ purpose: 'quiz' }), 'x')).toEqual([])
    expect(liveFieldLabels(item({ purpose: 'report' }), 'x')).toEqual([])
    expect(liveFieldLabels(item({ state: 'answered' }), 'x')).toEqual([])
  })
})

describe('Kommunikationsleiste', () => {
  const both = { feedback: words.feedback, chat: words.chat }
  it('nennt den Grund, wenn sie nicht über den Sessionkanal senden kann', () => {
    expect(barRefusal(item(), 2, { kind: 'terminal', state: undefined }, both)).toBe('Terminal-Session')
    expect(barRefusal(item(), 2, { kind: 'native', state: undefined }, both)).toBe('Chat nicht geöffnet')
    expect(barRefusal(item(), 2, { kind: undefined, state: undefined }, both)).toBe('Session unbekannt')
    expect(barRefusal(item(), 2, { kind: 'native', state: 'running' }, both)).toBe('Auftrag läuft')
    expect(barRefusal(item(), 2, { kind: 'native', state: 'observing' }, both)).toBe('Nur lesen')
  })

  it('bindet an die Fassung, zu der der Text entstand', () => {
    expect(barRefusal(item(), 2, { kind: 'native', state: 'free' }, both)).toBeUndefined()
    expect(barRefusal(item({ version: 3 }), 2, { kind: 'native', state: 'free' }, both)).toBe('Neue Version')
  })

  it('nennt im Auftrag Interaktion, Fassung als baseVersion und die Markierungen dieser Fassung', () => {
    const marked = item({
      annotations: [
        { eventId: 'e1', version: 1, anchor: { kind: 'page' }, comment: 'alt' },
        { eventId: 'e2', version: 2, anchor: { kind: 'page' }, comment: 'neu' }
      ]
    })
    const text = reviseMessage(words.feedback, marked, ' Kompakter ')
    expect(text).toContain('Interaktion i1')
    expect(text).toContain('baseVersion 2')
    expect(text).toContain('Markierungen dieser Fassung: 1')
    expect(text.endsWith('Kompakter')).toBe(true)
  })
})

describe('Rückfrage mit Fundstelle', () => {
  it('nennt Frage, Fassung und Fundstelle', () => {
    const text = askMessage(words.chat, item(), 'Warum so?', 'Version 2 · Seitenleiste')
    expect(text).toContain('Interaktion i1, Fassung 2')
    expect(text).toContain('Fundstelle: Version 2 · Seitenleiste')
  })

  it('trägt keine anderen lokalen Antworten, Entwürfe, Markierungen oder Live-Werte', () => {
    const secret = item({
      block: 'compose',
      compose: tree,
      draft: 'top',
      values: { track: 'stable', share: 40 },
      round: {
        branches: { active: { b1: { answers: { q1: 'Mein Entwurf' }, confirmed: false } }, inactive: {} },
        skipped: []
      } as unknown as NonNullable<FrameItem['round']>,
      sent: { kind: 'custom_answer', text: 'Privat', delivery: 'stored' },
      annotations: [{ eventId: 'e9', version: 2, anchor: { kind: 'page' }, comment: 'Geheimer Kommentar' }],
      live: ['track']
    })
    const text = askMessage(words.chat, secret, 'Warum?', 'Ganze Seite')
    for (const hidden of ['top', 'stable', '40', 'Privat', 'Mein Entwurf', 'Geheimer Kommentar', 'track', 'Kopfleiste'])
      expect(text).not.toContain(hidden)
  })
})

describe('Stelle auf dem eingefrorenen Bild', () => {
  it('rechnet den Zeiger auf dem verkleinerten Bild in Pixel des Ausschnitts um', () => {
    expect(pointOnImage({ x: 200, y: 75 }, { width: 400, height: 300 }, { width: 800, height: 600 })).toEqual({
      kind: 'point',
      x: 400,
      y: 150,
      width: 800,
      height: 600
    })
  })

  it('bleibt im Bild und nimmt kein leeres Bild an', () => {
    expect(pointOnImage({ x: 500, y: -4 }, { width: 400, height: 300 }, { width: 800, height: 600 })).toMatchObject({
      x: 800,
      y: 0
    })
    expect(pointOnImage({ x: 1, y: 1 }, { width: 0, height: 0 }, { width: 800, height: 600 })).toBeUndefined()
  })

  it('setzt den Punkt über dem Bild in Prozent', () => {
    expect(pointPercent({ kind: 'point', x: 400, y: 150, width: 800, height: 600 })).toEqual({
      left: '50%',
      top: '25%'
    })
  })
})
