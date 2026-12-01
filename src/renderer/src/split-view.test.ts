import { describe, expect, it } from 'vitest'
import { activate, close, drop, hover, openInActive, placement, whole } from './split-view'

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
    const split = drop(hover(whole, 'right'), 'right', 'docs/a.md')
    expect(split.second).toEqual({ side: 'right', path: 'docs/a.md' })
    expect(placement(split)).toEqual({ primary: 'left', secondary: 'right', target: false })
  })

  it('macht die neu geöffnete Hälfte aktiv', () => {
    expect(drop(whole, 'left', 'a.md').active).toBe('secondary')
  })

  it('ist bereits geteilt, gibt es keine Randzonen: Eintritt und Loslassen ändern nichts', () => {
    const split = drop(whole, 'right', 'a.md')
    expect(hover(split, 'left')).toBe(split)
    expect(drop(split, 'left', 'b.md')).toBe(split)
  })
})

describe('Geteilte Ansicht', () => {
  const split = drop(whole, 'right', 'b.md')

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
    expect(closed.promote).toBe('b.md')
  })

  it('ersetzt bei einem Klick im Explorer nur die aktive Hälfte', () => {
    const second = openInActive(split, 'c.md')
    expect(second).toEqual({ view: { ...split, second: { side: 'right', path: 'c.md' } }, primary: false })

    const first = openInActive(activate(split, 'primary'), 'c.md')
    expect(first.primary).toBe(true)
    expect(first.view.second?.path).toBe('b.md')
  })

  it('ersetzt ohne Teilung die einzige Ansicht', () => {
    expect(openInActive(whole, 'c.md')).toEqual({ view: whole, primary: true })
  })
})
