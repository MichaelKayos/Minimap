import { describe, expect, it } from 'vitest'
import { matches, visibleRows, type Expansion } from '@src/renderer/src/sessions/session-tree'
import { sid } from '@tests/fakes/session-id'
import { build, features, find, outline, session, sessionKeys, ticket } from './session-tree.testutil'

describe('Suche im Session-Baum', () => {
  const sessions = [
    session('s1', { title: 'Login bauen' }),
    session('s2', { title: 'Tests schreiben' }),
    session('s3', { title: 'LOGIN prüfen', startedFrom: sid('s2') }),
    session('s4', { title: 'Anderes' })
  ]

  it('matches ignoriert Groß- und Kleinschreibung und leere Suche', () => {
    expect(matches('Login', 'LOG')).toBe(true)
    expect(matches('Login', 'xyz')).toBe(false)
    expect(matches('Login', '')).toBe(false)
    expect(matches('Login', undefined)).toBe(false)
  })

  it('zeigt Treffer samt Vorfahren und lässt andere Geschwister weg', () => {
    const tree = build({ sessions, query: 'login' })
    expect(outline(tree)).toEqual(['loose:f:loose', '  session:s:s1', '  session:s:s2', '    session:s:s3'])
    expect(find(tree, 's:s1')).toMatchObject({ hit: true })
    expect(find(tree, 's:s2')).toMatchObject({ hit: false })
    expect(find(tree, 's:s3')).toMatchObject({ hit: true })
    expect(find(tree, 's:s4')).toBeUndefined()
  })

  it('faltet beim Suchen nicht: beendete Treffer sind Session-Knoten', () => {
    const tree = build({
      sessions: [
        session('e', { status: 'ended', title: 'Alt Login' }),
        session('x', { status: 'ended', title: 'Nope' })
      ],
      query: 'login'
    })
    expect(outline(tree)).toEqual(['loose:f:loose', '  session:s:e'])
  })

  it('ohne Suche steht dieselbe beendete Session in einer Faltung', () => {
    const tree = build({ sessions: [session('e', { status: 'ended', title: 'Alt Login' })] })
    expect(outline(tree)).toEqual(['loose:f:loose', '  fold:fold:f:loose', '    session:s:e'])
  })

  it('ein Ticket nach Nummer oder Titel zeigt alle seine Sessions', () => {
    const base = {
      sessions: [
        session('s1', { title: 'Eins' }),
        session('s2', { title: 'Zwei', startedFrom: sid('s1') }),
        session('s3', { title: 'Drei' })
      ],
      tickets: [ticket('22', 'a', ['s1'], 'Anmeldung'), ticket('23', 'a', ['s3'], 'Sonstiges')],
      features
    }
    for (const query of ['22', 'anmeld']) {
      const tree = build({ ...base, query })
      expect(sessionKeys(tree).sort()).toEqual(['s:s1', 's:s2'])
      expect(find(tree, 't:tickets/a/22.md')).toMatchObject({ hit: true })
      expect(find(tree, 't:tickets/a/23.md')).toBeUndefined()
    }
  })

  it('ein Feature nach Titel zeigt alle Sessions seiner Tickets', () => {
    const tree = build({
      sessions: [session('s1'), session('s2'), session('s3')],
      tickets: [ticket('1', 'a', ['s1']), ticket('2', 'a', ['s2']), ticket('1', 'b', ['s3'])],
      features,
      query: 'alph'
    })
    expect(tree).toHaveLength(1)
    expect(tree[0]).toMatchObject({ kind: 'feature', key: 'f:a', hit: true })
    expect(sessionKeys(tree).sort()).toEqual(['s:s1', 's:s2'])
  })

  it('bei einem Feature mit einem Ticket zeigt der Feature-Titel ebenfalls alle Sessions', () => {
    const tree = build({
      sessions: [session('s1'), session('s2')],
      tickets: [ticket('1', 'a', ['s1', 's2'])],
      features,
      query: 'alpha'
    })
    expect(sessionKeys(tree).sort()).toEqual(['s:s1', 's:s2'])
  })

  it('ein passendes Feature trifft nur sich selbst als Überschrift', () => {
    const tree = build({
      sessions: [session('s1'), session('s2')],
      tickets: [ticket('1', 'a', ['s1']), ticket('2', 'a', ['s2'])],
      features,
      query: 'alpha'
    })
    expect(tree[0]).toMatchObject({ hit: true })
    expect(find(tree, 't:tickets/a/1.md')).toMatchObject({ hit: false })
  })

  it('leere und nur aus Leerraum bestehende Suche ist keine Suche', () => {
    const plain = build({ sessions })
    expect(build({ sessions, query: '' })).toEqual(plain)
    expect(build({ sessions, query: '   ' })).toEqual(plain)
    expect(find(build({ sessions, query: '  ' }), 's:s1')).toMatchObject({ hit: false })
  })

  it('ohne Treffer bleibt der Baum leer', () => {
    expect(build({ sessions, query: 'gibtsnicht' })).toEqual([])
  })
})

describe('sichtbare Zeilen', () => {
  const closed: Expansion = { collapsed: new Set(), openFolds: new Set(), searching: false }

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
      openFolds: new Set(['s:s1', 't:tickets/a/1.md']),
      searching: false
    })
    expect(rows.find(({ node }) => node.key === 'fold:t:tickets/a/1.md')).toMatchObject({ expanded: false })
    expect(rows.find(({ node }) => node.key === 's:s1')).toMatchObject({ expanded: true })
  })

  it('bei einer Suche ist alles offen, auch Zugeklapptes', () => {
    const rows = visibleRows(tree, {
      collapsed: new Set(['s:s1', 't:tickets/a/1.md']),
      openFolds: new Set(),
      searching: true
    })
    expect(rows.map(({ node }) => node.key)).toEqual(
      expect.arrayContaining(['s:s2', 's:e1', 's:e2', 'fold:t:tickets/a/1.md'])
    )
    expect(rows.filter(({ expanded }) => expanded === false)).toEqual([])
  })

  it('ein leerer Baum hat keine Zeilen', () => {
    expect(visibleRows([], closed)).toEqual([])
  })
})
