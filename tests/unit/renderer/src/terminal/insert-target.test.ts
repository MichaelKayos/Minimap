import { describe, expect, it } from 'vitest'
import { insertTarget } from '@src/renderer/src/terminal/insert-target'
import { activate, single, split, type Content } from '@src/renderer/src/frame/layout'
import { sid } from '@tests/fakes/session-id'

const terminal = (id: string): Content => ({ kind: 'session', id: sid(id), reading: false })
const file: Content = { kind: 'file', path: 'README.md' }

describe('insertTarget', () => {
  it('wählt im Vollbild das bedienbare Terminal', () => {
    expect(insertTarget(single('p1', terminal('a')), new Set(['a']))).toBe('a')
  })

  // Im Raster, bei einer Datei-Vorschau oder in der Leseansicht gibt es keine
  // Session im Vollbild.
  it('wählt nichts, wenn keine Session im Vollbild ist', () => {
    expect(insertTarget(undefined, new Set(['a']))).toBeUndefined()
    expect(insertTarget(single('p1', file), new Set(['a']))).toBeUndefined()
    expect(insertTarget(single('p1', { kind: 'session', id: sid('a'), reading: true }), new Set(['a']))).toBeUndefined()
  })

  // Bis zur ersten Ausgabe läuft noch die Login-Shell, danach kann attach enden.
  it('wählt nichts, solange das Terminal nicht bedienbar ist', () => {
    expect(insertTarget(single('p1', terminal('a')), new Set())).toBeUndefined()
  })

  it('wählt in der geteilten Ansicht nur das aktive Feld', () => {
    const ready = new Set(['a', 'b'])
    const both = split(single('p1', terminal('a')), 'p1', 'right', 'p2', terminal('b'))
    expect(insertTarget(activate(both, 'p1'), ready)).toBe('a')
    expect(insertTarget(both, ready)).toBe('b')
  })

  // Ist das aktive Feld eine Datei oder Leseansicht, bleibt die aktive Session
  // die, die zuletzt aktiv war (app-rahmen/39, Nacharbeit 2026-12-10).
  it('wählt bei einer Datei im aktiven Feld die zuletzt aktive Session der Anordnung', () => {
    const ready = new Set(['a', 'b'])
    const three = split(
      split(single('p1', terminal('a')), 'p1', 'right', 'p2', terminal('b')),
      'p2',
      'right',
      'p3',
      file
    )
    expect(insertTarget(three, ready, 'a')).toBe('a')
    expect(insertTarget(three, ready, 'b')).toBe('b')
    expect(insertTarget(activate(three, 'p1'), ready, 'b')).toBe('a')
  })

  it('wählt ohne zuletzt aktive Session nur die einzige bedienbare', () => {
    const withFile = split(single('p1', terminal('a')), 'p1', 'right', 'p2', file)
    expect(insertTarget(withFile, new Set(['a']))).toBe('a')
    expect(insertTarget(withFile, new Set(['a']), 'weg')).toBe('a')
    expect(insertTarget(withFile, new Set())).toBeUndefined()
    const two = split(split(single('p1', terminal('a')), 'p1', 'right', 'p2', terminal('b')), 'p2', 'right', 'p3', file)
    expect(insertTarget(two, new Set(['a', 'b']))).toBeUndefined()
    expect(insertTarget(two, new Set(['a', 'b']), 'weg')).toBeUndefined()
  })

  it('wählt nichts, wenn das aktive Terminal nicht bedienbar ist, auch wenn ein anderes es ist', () => {
    const both = split(single('p1', terminal('a')), 'p1', 'right', 'p2', terminal('b'))
    expect(insertTarget(both, new Set(['a']), 'a')).toBeUndefined()
  })
})
