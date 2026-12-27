import { describe, expect, it } from 'vitest'
import { visibleRows, type Expansion } from '@src/renderer/src/sessions/session-tree'
import { sid } from '@tests/fakes/session-id'
import { build, features, session, ticket } from './session-tree.testutil'

describe('sichtbare Zeilen', () => {
  const closed: Expansion = { collapsed: new Set(), openFolds: new Set() }

  const tree = build({
    sessions: [
      session('s1'),
      session('s2', { startedFrom: sid('s1') }),
      session('s3'),
      session('e1', { status: 'ended' }),
      session('e2', { status: 'ended' }),
      session('lose')
    ],
    tickets: [ticket('1', 'a', ['s1', 's3', 'e1', 'e2']), ticket('2', 'a', ['lose-nicht'])],
    features
  })
  // Bau: Ticket 2 hat keine Session, also nur ein Ticket und damit eine gemeinsame Überschrift.

  it('legt Ebene, Stelle und Geschwister fest', () => {
    const rows = visibleRows(tree, closed)
    expect(rows.map(({ node, depth }) => `${depth}:${node.key}`)).toEqual([
      '0:t:tickets/a/1.md',
      '1:s:s1',
      '2:s:s2',
      '1:s:s3',
      '1:fold:t:tickets/a/1.md',
      '0:f:loose',
      '1:s:lose'
    ])
    expect(rows[0]).toMatchObject({ position: 1, siblings: 2, parentKey: undefined, expanded: true })
    expect(rows[1]).toMatchObject({ position: 1, siblings: 3, parentKey: 't:tickets/a/1.md', expanded: true })
    expect(rows[2]).toMatchObject({ position: 1, siblings: 1, parentKey: 's:s1', expanded: undefined })
    expect(rows[3]).toMatchObject({ position: 2, siblings: 3 })
    expect(rows[5]).toMatchObject({ position: 2, siblings: 2 })
  })

  it('zugeklappte Schlüssel verstecken ihre Kinder', () => {
    const rows = visibleRows(tree, { ...closed, collapsed: new Set(['s:s1', 'f:loose']) })
    expect(rows.map(({ node }) => node.key)).toEqual([
      't:tickets/a/1.md',
      's:s1',
      's:s3',
      'fold:t:tickets/a/1.md',
      'f:loose'
    ])
    expect(rows.find(({ node }) => node.key === 's:s1')).toMatchObject({ expanded: false })
    expect(rows.find(({ node }) => node.key === 'f:loose')).toMatchObject({ expanded: false })
  })

  it('Faltungen sind zu, bis sie in openFolds stehen', () => {
    const fold = 'fold:t:tickets/a/1.md'
    const before = visibleRows(tree, closed)
    expect(before.find(({ node }) => node.key === fold)).toMatchObject({ expanded: false })
    expect(before.some(({ node }) => node.key === 's:e1')).toBe(false)

    const after = visibleRows(tree, { ...closed, openFolds: new Set([fold]) })
    expect(after.find(({ node }) => node.key === fold)).toMatchObject({ expanded: true })
    const e1 = after.find(({ node }) => node.key === 's:e1')
    expect(e1).toMatchObject({ depth: 2, parentKey: fold, position: 1, siblings: 2 })
    expect(after.some(({ node }) => node.key === 's:e2')).toBe(true)
  })

  it('collapsed zählt für Faltungen nicht; openFolds zählt für Überschriften nicht', () => {
    const rows = visibleRows(tree, {
      collapsed: new Set(['fold:t:tickets/a/1.md']),
      openFolds: new Set(['s:s1', 't:tickets/a/1.md'])
    })
    expect(rows.find(({ node }) => node.key === 'fold:t:tickets/a/1.md')).toMatchObject({ expanded: false })
    expect(rows.find(({ node }) => node.key === 's:s1')).toMatchObject({ expanded: true })
  })

  it('ein leerer Baum hat keine Zeilen', () => {
    expect(visibleRows([], closed)).toEqual([])
  })
})
