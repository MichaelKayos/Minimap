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

  it('wählt nichts, wenn das aktive Feld eine Datei zeigt', () => {
    const ready = new Set(['a'])
    const withFile = split(single('p1', terminal('a')), 'p1', 'right', 'p2', file)
    expect(insertTarget(withFile, ready)).toBeUndefined()
    expect(insertTarget(activate(withFile, 'p1'), ready)).toBe('a')
  })

  it('wählt nichts, wenn das aktive ältere Feld eine Datei zeigt, auch wenn das andere ein Terminal hat', () => {
    const view = activate(split(single('p1', file), 'p1', 'right', 'p2', terminal('b')), 'p1')
    expect(insertTarget(view, new Set(['b']))).toBeUndefined()
  })
})
