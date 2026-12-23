// native-agent-sessions/53: Leseposition, Auswahl und gebündelte Ansagen im nativen Verlauf, als reine Entscheidungen
// über reproduzierbare Ereignisfolgen.
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { NativeRow } from '@src/renderer/src/sessions/native-timeline'
import {
  completedIds,
  createContributionNotes,
  placeOf,
  scrollFor,
  selectionInside
} from '@src/renderer/src/sessions/native-reading'

afterEach(() => {
  vi.useRealTimers()
})

const rows = [
  { id: 'u1', top: 0, bottom: 100 },
  { id: 'a1', top: 110, bottom: 400 },
  { id: 'u2', top: 410, bottom: 450 }
]

describe('placeOf und scrollFor: Die Leseposition hängt an einer Zeile', () => {
  it('merkt sich am Ende nur das Ende', () => {
    expect(placeOf(rows, 0, 300, true)).toEqual({ atEnd: true })
  })

  it('merkt sich weiter oben die erste sichtbare Zeile mit ihrem Abstand zum Rand', () => {
    // Die Ansicht beginnt bei 200: Die erste Zeile steht ganz darüber, die zweite ragt hinein.
    expect(placeOf(rows, 200, 900, false)).toEqual({ atEnd: false, rowId: 'a1', offset: -90, scrollTop: 900 })
  })

  it('stellt die Zeile an dieselbe Stelle, auch wenn darüber etwas gewachsen ist', () => {
    const place = placeOf(rows, 200, 900, false)
    // Nach der Rückkehr steht die Zeile 250 Pixel tiefer als zuvor.
    expect(scrollFor(place, { scrollTop: 900, scrollHeight: 5000 }, 360, 200)).toBe(1150)
  })

  it('fällt ohne die Zeile auf die gemerkte Scrollhöhe zurück und folgt am Ende dem Ende', () => {
    const place = placeOf(rows, 200, 900, false)
    expect(scrollFor(place, { scrollTop: 0, scrollHeight: 5000 }, undefined, 200)).toBe(900)
    expect(scrollFor({ atEnd: true }, { scrollTop: 0, scrollHeight: 5000 }, undefined, 200)).toBe(5000)
  })

  it('merkt sich ohne sichtbare Zeile die Scrollhöhe', () => {
    expect(placeOf([], 0, 40, false)).toEqual({ atEnd: false, rowId: undefined, offset: 0, scrollTop: 40 })
  })
})

describe('selectionInside: Eine Textauswahl im Verlauf hält ihn an', () => {
  const inside = { contains: (node: unknown) => node === 'text' }
  it('zählt nur eine nicht leere Auswahl im Verlauf', () => {
    expect(selectionInside({ isCollapsed: false, anchorNode: 'text', focusNode: 'text' }, inside)).toBe(true)
    expect(selectionInside({ isCollapsed: true, anchorNode: 'text', focusNode: 'text' }, inside)).toBe(false)
    expect(selectionInside({ isCollapsed: false, anchorNode: 'other', focusNode: 'other' }, inside)).toBe(false)
    expect(selectionInside(null, inside)).toBe(false)
  })
})

describe('completedIds: Was als fertiger Beitrag zählt', () => {
  const stream: NativeRow[] = [
    { id: 'u1', kind: 'user', text: 'Frage' },
    { id: 'a1', kind: 'assistant', text: 'Fertig', state: 'done' },
    { id: 'e1', kind: 'event', event: { kind: 'closed' } as never, hadFailure: false },
    { id: 'a2', kind: 'assistant', text: 'Läuft', state: 'streaming' }
  ]
  it('lässt die laufende letzte Antwort, Nutzerbeiträge und Ereignisse weg', () => {
    expect(completedIds(stream, true)).toEqual(['a1'])
    expect(completedIds(stream, false)).toEqual(['a1', 'a2'])
  })
})

describe('createContributionNotes: Ansagen gebündelt statt pro Token', () => {
  function setup() {
    vi.useFakeTimers()
    const say = vi.fn()
    const notes = createContributionNotes(say, 1500)
    return { say, notes }
  }

  it('sagt den Verlauf beim Öffnen nicht an', () => {
    const { say, notes } = setup()
    notes.observe(['a1', 'a2'])
    vi.advanceTimersByTime(5000)
    expect(say).not.toHaveBeenCalled()
  })

  it('sagt hundert Textfragmente derselben Antwort nicht an und ihren Abschluss genau einmal', () => {
    const { say, notes } = setup()
    notes.observe([])
    // Jedes Fragment ändert den Verlauf, aber die laufende Antwort zählt noch nicht.
    for (let token = 0; token < 100; token++) notes.observe([])
    vi.advanceTimersByTime(5000)
    expect(say).not.toHaveBeenCalled()
    notes.observe(['a1'])
    notes.observe(['a1'])
    vi.advanceTimersByTime(1500)
    expect(say).toHaveBeenCalledExactlyOnceWith(1)
  })

  it('bündelt mehrere Beiträge kurz nacheinander zu einer Ansage', () => {
    const { say, notes } = setup()
    notes.observe([])
    notes.observe(['a1'])
    vi.advanceTimersByTime(500)
    notes.observe(['a1', 'b1', 'a2'])
    vi.advanceTimersByTime(1000)
    expect(say).toHaveBeenCalledExactlyOnceWith(3)
  })

  it('sagt beim Laufende sofort an, was offen ist, und danach nichts doppelt', () => {
    const { say, notes } = setup()
    notes.observe([])
    notes.observe(['a1'])
    notes.flush()
    expect(say).toHaveBeenCalledExactlyOnceWith(1)
    vi.advanceTimersByTime(5000)
    notes.flush()
    expect(say).toHaveBeenCalledOnce()
  })

  it('sagt nach dem Abbau nichts mehr an', () => {
    const { say, notes } = setup()
    notes.observe([])
    notes.observe(['a1'])
    notes.dispose()
    vi.advanceTimersByTime(5000)
    expect(say).not.toHaveBeenCalled()
  })
})
