import { describe, expect, it } from 'vitest'
import { boardShortcut, canWorkOn, hintsOf } from './board-view'

/** Ein Element, das nur die genannten Selektoren in seinen Vorfahren findet. */
const element = (...matches: string[]): { closest: (selectors: string) => unknown } => ({
  closest: (selectors: string) => (matches.includes(selectors) ? {} : null)
})
const FIELDS = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'
const body = element()
const inBoard = element('.workflow')

const key = (patch: Partial<Parameters<typeof boardShortcut>[0]> = {}): Parameters<typeof boardShortcut>[0] => ({
  key: 'n', defaultPrevented: false, ctrlKey: false, metaKey: false, altKey: false, isComposing: false, ...patch
})
const context = (patch: Partial<Parameters<typeof boardShortcut>[1]> = {}): Parameters<typeof boardShortcut>[1] => ({
  target: inBoard, body, inFront: () => true, canAdd: true, ...patch
})

describe('Tasten im Board', () => {
  it('legt mit N ein Ticket an und springt mit / in die Suche', () => {
    expect(boardShortcut(key(), context())).toBe('new')
    expect(boardShortcut(key({ key: 'N' }), context())).toBe('new')
    expect(boardShortcut(key({ key: '/' }), context())).toBe('search')
    expect(boardShortcut(key({ key: 'x' }), context())).toBeUndefined()
  })

  it('reagiert nicht mit Zusatztasten, beim Schreiben mit IME oder nach einer anderen Behandlung', () => {
    for (const patch of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { isComposing: true }, { defaultPrevented: true }]) {
      expect(boardShortcut(key(patch), context())).toBeUndefined()
      expect(boardShortcut(key({ ...patch, key: '/' }), context())).toBeUndefined()
    }
  })

  it('gilt ohne Fokus und im Board, nicht in Eingabefeldern und nicht außerhalb', () => {
    expect(boardShortcut(key(), context({ target: undefined }))).toBe('new')
    expect(boardShortcut(key(), context({ target: body }))).toBe('new')
    expect(boardShortcut(key(), context({ target: element('.workflow', FIELDS) }))).toBeUndefined()
    expect(boardShortcut(key({ key: '/' }), context({ target: element(FIELDS) }))).toBeUndefined()
    expect(boardShortcut(key(), context({ target: element() }))).toBeUndefined()
  })

  it('fragt erst zuletzt, ob das Board vorn liegt, und schweigt sonst', () => {
    let asked = 0
    const inFront = (): boolean => (asked++, false)
    expect(boardShortcut(key({ key: 'x' }), context({ inFront }))).toBeUndefined()
    expect(asked).toBe(0)
    expect(boardShortcut(key({ key: '/' }), context({ inFront }))).toBeUndefined()
    expect(asked).toBe(1)
  })

  it('legt ohne Feature oder in einem eingestellten nichts an, die Suche geht weiter', () => {
    expect(boardShortcut(key(), context({ canAdd: false }))).toBeUndefined()
    expect(boardShortcut(key({ key: '/' }), context({ canAdd: false }))).toBe('search')
  })
})

describe('Arbeit am Ticket', () => {
  it('geht nur an offenen Tickets eines aktiven Features', () => {
    expect(canWorkOn({ status: 'ready-for-agent' }, { sunset: false })).toBe(true)
    expect(canWorkOn({ status: 'ready-for-agent' }, undefined)).toBe(true)
    expect(canWorkOn({ status: 'ready-for-agent' }, { sunset: true })).toBe(false)
    expect(canWorkOn({ status: 'resolved' }, { sunset: false })).toBe(false)
    expect(canWorkOn({ status: 'archived' }, { sunset: false })).toBe(false)
  })
})

describe('Hinweise auf Karte und Zeile', () => {
  const words = {
    hintCriteria: (checked: number, all: number) => `${checked} von ${all}`,
    hintReferences: (count: number) => `${count} Referenzen`,
    hintSessions: (count: number) => `${count} Sessions`
  }

  it('nennt nur, was es gibt, in fester Folge', () => {
    expect(hintsOf({ criteria: [], references: [], sessions: [] }, words)).toEqual([])
    expect(hintsOf({
      criteria: [{ label: 'a', checked: true }, { label: 'b', checked: false }],
      references: ['x.md'],
      sessions: ['s1', 's2']
    }, words)).toEqual([
      { key: 'criteria', icon: 'check', text: '1/2', label: '1 von 2', done: false },
      { key: 'references', icon: 'file', text: '1', label: '1 Referenzen' },
      { key: 'sessions', icon: 'history', text: '2', label: '2 Sessions' }
    ])
  })

  it('markiert die Kriterien als erledigt, wenn alle geprüft sind', () => {
    expect(hintsOf({ criteria: [{ label: 'a', checked: true }], references: [], sessions: [] }, words))
      .toEqual([{ key: 'criteria', icon: 'check', text: '1/1', label: '1 von 1', done: true }])
  })
})
