import { describe, expect, it } from 'vitest'
import { activate, type Content, close, drop, hover, openInActive, placement, replaceSecond, resize, secondSessionId, shares, whole } from '../../../../src/renderer/src/split-view'

const file = (path: string): Content => ({ kind: 'file', path })
const session = (id: string, reading = false): Content => ({ kind: 'session', id, reading })

describe('Datei an den Rand des Vollbilds ziehen', () => {
  it('zeigt ohne Ziehen die eine Ansicht im Vollbild', () => {
    expect(placement(whole)).toEqual({ primary: 'full', target: false })
  })

  it('halbiert die Ansicht beim Eintritt in die rechte Zone und rückt sie nach links', () => {
    expect(placement(hover(whole, 'right'))).toEqual({
      primary: 'left',
      secondary: 'right',
      target: true
    })
  })

  it('halbiert die Ansicht beim Eintritt in die linke Zone und rückt sie nach rechts', () => {
    expect(placement(hover(whole, 'left'))).toEqual({
      primary: 'right',
      secondary: 'left',
      target: true
    })
  })

  it('stellt das Vollbild wieder her, wenn man die Zone verlässt oder abbricht', () => {
    expect(placement(hover(hover(whole, 'left'), undefined))).toEqual(placement(whole))
  })

  it('öffnet die Datei beim Loslassen in der freien Hälfte, nicht mehr als Ziel', () => {
    const split = drop(hover(whole, 'right'), 'right', file('docs/a.md'))
    expect(split.second).toEqual({ side: 'right', content: file('docs/a.md') })
    expect(placement(split)).toEqual({ primary: 'left', secondary: 'right', target: false })
  })

  it('macht die neu geöffnete Hälfte aktiv', () => {
    expect(drop(whole, 'left', file('a.md')).active).toBe('secondary')
  })

  it('ist bereits geteilt, gibt es keine Randzonen: Eintritt und Loslassen ändern nichts', () => {
    const split = drop(whole, 'right', file('a.md'))
    expect(hover(split, 'left')).toBe(split)
    expect(drop(split, 'left', file('b.md'))).toBe(split)
  })
})

describe('Geteilte Ansicht', () => {
  const split = drop(whole, 'right', file('b.md'))

  it('macht eine Hälfte per Klick aktiv, immer genau eine', () => {
    expect(activate(split, 'primary').active).toBe('primary')
    expect(activate(activate(split, 'primary'), 'secondary').active).toBe('secondary')
  })

  it('wird mit ✕ auf der zweiten Hälfte wieder Vollbild der ersten', () => {
    const closed = close(split, 'secondary')
    expect(closed.view).toEqual(whole)
    expect(closed.promote).toBeUndefined()
  })

  it('wird mit ✕ auf der ersten Hälfte zum Vollbild der zweiten Datei', () => {
    const closed = close(split, 'primary')
    expect(closed.view).toEqual(whole)
    expect(closed.promote).toEqual(file('b.md'))
  })

  it('ersetzt bei einem Klick im Explorer nur die aktive Hälfte', () => {
    const second = openInActive(split, 'c.md')
    expect(second).toEqual({ view: { ...split, second: { side: 'right', content: file('c.md') } }, primary: false })

    const first = openInActive(activate(split, 'primary'), 'c.md')
    expect(first.primary).toBe(true)
    expect(first.view.second?.content).toEqual(file('b.md'))
  })

  it('ersetzt ohne Teilung die einzige Ansicht', () => {
    expect(openInActive(whole, 'c.md')).toEqual({ view: whole, primary: true })
  })
})

describe('Session an den Rand ziehen', () => {
  const split = drop(whole, 'left', session('s1'))

  it('öffnet die Session beim Loslassen in der freien Hälfte, Datei und Session gleich', () => {
    expect(split.second).toEqual({ side: 'left', content: session('s1', false) })
    expect(placement(split)).toEqual({ primary: 'right', secondary: 'left', target: false })
    expect(drop(split, 'right', session('s2'))).toBe(split)
  })

  it('ersetzt bei einem Klick im Explorer die aktive zweite Session durch die Datei', () => {
    expect(openInActive(split, 'c.md').view.second?.content).toEqual(file('c.md'))
  })

  it('wird mit ✕ auf der ersten Hälfte zum Vollbild der zweiten Session', () => {
    expect(close(split, 'primary').promote).toEqual(session('s1'))
  })

  it('kennt die offenen Sessions beider Hälften', () => {
    expect(secondSessionId(split)).toBe('s1')
    expect(secondSessionId(drop(whole, 'left', file('a.md')))).toBeUndefined()
    expect(secondSessionId(whole)).toBeUndefined()
  })

  it('ersetzt die aktive zweite Hälfte durch eine andere Session', () => {
    expect(replaceSecond(split, session('s2')).second?.content).toEqual(session('s2'))
    expect(replaceSecond(whole, session('s2'))).toBe(whole)
  })
})

describe('Teiler zwischen den Hälften verschieben', () => {
  const split = drop(whole, 'right', file('b.md'))

  it('beginnt jede Teilung bei 50/50', () => {
    expect(shares(split)).toEqual({ left: 50, right: 50 })
  })

  it('verschiebt das Verhältnis stufenlos dorthin, wo der Teiler steht', () => {
    expect(shares(resize(split, 30))).toEqual({ left: 30, right: 70 })
    expect(shares(resize(split, 72.5))).toEqual({ left: 72.5, right: 27.5 })
  })

  it('lässt keine Hälfte schmaler als 15 % werden, auch wenn die Maus weiter geht', () => {
    expect(shares(resize(split, 15))).toEqual({ left: 15, right: 85 })
    expect(shares(resize(split, 3))).toEqual({ left: 15, right: 85 })
    expect(shares(resize(split, 99))).toEqual({ left: 85, right: 15 })
    expect(shares(resize(split, -20))).toEqual({ left: 15, right: 85 })
  })
  it('beginnt nach ✕ und neuer Teilung wieder bei 50/50', () => {
    const moved = resize(split, 30)
    const again = drop(hover(close(moved, 'secondary').view, 'left'), 'left', file('c.md'))
    expect(shares(again)).toEqual({ left: 50, right: 50 })
  })

  it('behält das Verhältnis, wenn eine Hälfte etwas anderes zeigt', () => {
    const moved = resize(split, 30)
    expect(shares(openInActive(moved, 'c.md').view)).toEqual({ left: 30, right: 70 })
    expect(shares(replaceSecond(moved, session('s2')))).toEqual({ left: 30, right: 70 })
    expect(shares(activate(moved, 'primary'))).toEqual({ left: 30, right: 70 })
  })

  it('verschiebt ohne Teilung nichts', () => {
    expect(resize(whole, 30)).toBe(whole)
    expect(resize(hover(whole, 'right'), 30)).toEqual(hover(whole, 'right'))
  })
})

describe('Datei neben Datei', () => {
  it('zeigt beim Ziehen einer zweiten Datei an den rechten Rand beide nebeneinander, jede mit ✕', () => {
    // Die erste Datei füllt den Hauptbereich (`primary`), die zweite kommt dazu.
    const split = drop(hover(whole, 'right'), 'right', file('docs/b.md'))
    expect(placement(split)).toEqual({ primary: 'left', secondary: 'right', target: false })
    expect(shares(split)).toEqual({ left: 50, right: 50 })
    // Beide Hälften lassen sich schließen: Die andere wird wieder Vollbild.
    expect(close(split, 'secondary')).toEqual({ view: whole, promote: undefined })
    expect(close(split, 'primary')).toEqual({ view: whole, promote: file('docs/b.md') })
  })

  it('am linken Rand liegt die zweite Datei links und die erste rechts', () => {
    expect(placement(drop(hover(whole, 'left'), 'left', file('docs/b.md')))).toEqual({
      primary: 'right',
      secondary: 'left',
      target: false
    })
  })
})
