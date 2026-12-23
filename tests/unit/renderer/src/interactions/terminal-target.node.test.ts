// agent-driven-interactions/34: Welche Interaktion ein Verweis im Terminal und der Eintrag im Sessionkopf öffnen.
import { describe, expect, it } from 'vitest'
import { entryKindOf, headerTarget, linkTarget } from '@src/renderer/src/interactions/terminal-target'
import type { FrameItem } from '@src/shared/interactions/frame'
import { sid } from '@tests/fakes/session-id'

const item = (id: string, parts: Partial<FrameItem> = {}): FrameItem => ({
  interactionId: id,
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  question: { id: 'q', options: [{ id: 'a', label: 'A' }] },
  ...parts
})

const nav = item('nav')
const style = item('stil', { purpose: 'quiz' })
const foreign = item('fremd', { sessionId: sid('s2') })
const answered = item('fertig', {
  state: 'answered',
  sent: { kind: 'answer', optionId: 'a', delivery: 'delivered' }
})
const items = [nav, style, foreign, answered]

describe('Ziel eines Verweises im Terminal', () => {
  it('zwei Verweise derselben Session öffnen je ihre eigene Interaktion', () => {
    expect(linkTarget(items, sid('s1'), 'minimap://interaction/nav')).toEqual({ item: nav })
    expect(linkTarget(items, sid('s1'), 'minimap://interaction/stil')).toEqual({ item: style })
  })

  it('auch eine abgeschlossene Interaktion, um ihre Antwort zu zeigen', () => {
    expect(linkTarget(items, sid('s1'), 'minimap://interaction/fertig')).toEqual({ item: answered })
  })

  it('weist ein unbekanntes Ziel, eine fremde Session und einen anderen Verweis ab', () => {
    expect(linkTarget(items, sid('s1'), 'minimap://interaction/gibt-es-nicht')).toEqual({ reason: 'unknown' })
    expect(linkTarget(items, sid('s1'), 'minimap://interaction/fremd')).toEqual({ reason: 'other-session' })
    expect(linkTarget(items, sid('s1'), 'minimap://session/s1')).toEqual({ reason: 'unknown' })
    expect(linkTarget(items, sid('s1'), 'minimap://interaction/nav?x=1')).toEqual({ reason: 'unknown' })
  })
})

describe('Kette einer Session nach /bg und /clear (I13)', () => {
  // Die Seite gehört der früheren ID s1; die Session läuft jetzt als s9 weiter (`replaces`).
  const chain = { id: sid('s9'), replaces: [sid('s1')] }

  it('der Verweis öffnet die Seite der früheren ID derselben Session', () => {
    expect(linkTarget(items, chain, 'minimap://interaction/nav')).toEqual({ item: nav })
    expect(linkTarget(items, chain, 'minimap://interaction/fremd')).toEqual({ reason: 'other-session' })
  })

  it('der Eintrag im Sessionkopf findet die Seiten der früheren ID', () => {
    expect(headerTarget(items, chain, 'stil')).toBe(style)
    expect(headerTarget(items, { id: sid('s9') }, undefined)).toBeUndefined()
  })
})

describe('Eintrag im Sessionkopf', () => {
  it('nimmt die gewählte Interaktion der Session, damit ihr Entwurf bleibt, sonst die dringendste', () => {
    expect(headerTarget(items, sid('s1'), 'stil')).toBe(style)
    expect(headerTarget([answered, nav], sid('s1'), undefined)).toBe(nav)
    expect(headerTarget(items, sid('s1'), 'fremd')).toBe(nav)
  })

  it('bleibt ohne Interaktion der Session leer, auch ohne anklickbare Ausgabe nur mit eigenen', () => {
    expect(headerTarget(items, sid('s3'), undefined)).toBeUndefined()
    expect(headerTarget([answered], sid('s1'), undefined)).toBe(answered)
  })

  it('nennt die Art: Entscheidung, Quiz, Bericht und Übersicht für reine Informationen', () => {
    expect(entryKindOf(nav)).toBe('decision')
    expect(entryKindOf(style)).toBe('quiz')
    expect(entryKindOf(item('r', { purpose: 'report' }))).toBe('report')
    expect(entryKindOf(item('i', { state: 'published' }))).toBe('overview')
  })
})
