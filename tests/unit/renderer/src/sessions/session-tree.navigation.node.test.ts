import { describe, expect, it } from 'vitest'
import {
  canOpenBeside,
  ancestorKeys,
  carriedKeys,
  HOSTED_KEY,
  LOOSE_KEY,
  TERMINALS_KEY,
  renamedKeys,
  typeAheadIndex,
  visibleRows,
  type Expansion
} from '@src/renderer/src/sessions/session-tree'
import { sid } from '@tests/fakes/session-id'
import { type TestSession, build, features, find, outline, session, ticket } from './session-tree.testutil'

describe('Vorfahren', () => {
  const tree = build({
    sessions: [session('s1'), session('s2', { startedFrom: sid('s1') }), session('s3'), session('lose')],
    tickets: [ticket('1', 'a', ['s1']), ticket('2', 'a', ['s3'])],
    features
  })

  it('ancestorKeys nennt die Schlüssel von oben nach unten ohne die Session selbst', () => {
    expect(ancestorKeys(tree, 's:s2')).toEqual(['f:a', 't:tickets/a/1.md', 's:s1'])
    expect(ancestorKeys(tree, 's:lose')).toEqual([LOOSE_KEY])
    expect(ancestorKeys(tree, 'f:a')).toEqual([])
  })

  it('ancestorKeys findet Sessions in Faltungen', () => {
    const withFold = build({ sessions: [session('e', { status: 'ended' })] })
    expect(ancestorKeys(withFold, 's:e')).toEqual([LOOSE_KEY, 'fold:f:loose'])
  })

  it('ancestorKeys ist undefined für Unbekanntes', () => {
    expect(ancestorKeys(tree, 's:nope')).toBeUndefined()
    expect(ancestorKeys([], 's:s1')).toBeUndefined()
  })
})

describe('Gruppe „Terminals“ (terminal/45)', () => {
  const shells = [
    { id: '1', title: 'Terminal · Minimap', ended: false },
    { id: '2', title: 'npm run dev', ended: true }
  ]

  it('eine leere Shell-Liste zeigt die Gruppe am Ende', () => {
    expect(outline(build({ sessions: [session('a')] }))).toEqual([`loose:${LOOSE_KEY}`, '  session:s:a'])
    expect(outline(build({ sessions: [session('a')], shells: [] }))).toEqual([
      `loose:${LOOSE_KEY}`,
      '  session:s:a',
      `terminals:${TERMINALS_KEY}`
    ])
  })

  it('mit Shells steht sie ganz unten, auch nach „In anderer App“, die Shells in ihrer Reihenfolge', () => {
    const tree = build({ sessions: [session('a'), session('b', { hostApp: 'desktop' })], shells })
    expect(outline(tree)).toEqual([
      `loose:${LOOSE_KEY}`,
      '  session:s:a',
      `hosted:${HOSTED_KEY}`,
      '  session:s:b',
      `terminals:${TERMINALS_KEY}`,
      '  shell:sh:1',
      '  shell:sh:2'
    ])
    const group = find(tree, TERMINALS_KEY)
    expect(group?.kind === 'terminals' && group.title).toBe('Terminals')
  })

  it('auch ohne Sessions steht die Gruppe da, und sie braucht nie dich', () => {
    const tree = build({ sessions: [session('w', { status: 'needs-you' })], shells })
    const group = find(tree, TERMINALS_KEY)
    expect(group?.kind === 'terminals' && group.activity).toBeUndefined()
    expect(outline(build({ shells }))[0]).toBe(`terminals:${TERMINALS_KEY}`)
  })

  it('jede Zeile trägt den Titel ihrer Shell', () => {
    const row = find(build({ shells }), 'sh:2')
    expect(row?.kind === 'shell' && row.title).toBe('npm run dev')
  })

  it('zuklappen wie die anderen Gruppen', () => {
    const tree = build({ shells })
    const open: Expansion = { collapsed: new Set(), openFolds: new Set() }
    expect(visibleRows(tree, open).map(({ node, expanded }) => [node.key, expanded])).toEqual([
      [TERMINALS_KEY, true],
      ['sh:1', undefined],
      ['sh:2', undefined]
    ])
    expect(visibleRows(tree, { ...open, collapsed: new Set([TERMINALS_KEY]) })).toHaveLength(1)
  })
})

describe('Tippen im Baum', () => {
  const texts = [['Alpha'], ['Beta'], ['Anton'], ['22', 'Feature', 'Projekt'], ['Bert']]

  it('springt zur ersten Zeile ab der jetzigen mit diesem Anfang', () => {
    expect(typeAheadIndex(texts, 'b', 0)).toBe(1)
    expect(typeAheadIndex(texts, 'be', 1)).toBe(1)
    expect(typeAheadIndex(texts, 'ber', 1)).toBe(4)
  })

  it('derselbe Buchstabe mehrmals springt weiter, auch über das Ende hinaus', () => {
    expect(typeAheadIndex(texts, 'a', 0)).toBe(2)
    expect(typeAheadIndex(texts, 'aa', 2)).toBe(0)
    expect(typeAheadIndex(texts, 'AA', 2)).toBe(0)
  })

  it('jeder sichtbare Anfang einer Zeile zählt, ohne Groß- und Kleinschreibung', () => {
    expect(typeAheadIndex(texts, 'fe', 0)).toBe(3)
    expect(typeAheadIndex(texts, 'PRO', 0)).toBe(3)
    expect(typeAheadIndex(texts, '2', 0)).toBe(3)
  })

  it('Leerzeichen gehören zum Wort', () => {
    expect(typeAheadIndex([['PR17 testing'], ['PR17 review']], 'pr17 r', 0)).toBe(1)
  })

  it('ohne Treffer, ohne Zeilen oder ohne Text: kein Sprung', () => {
    expect(typeAheadIndex(texts, 'z', 0)).toBeUndefined()
    expect(typeAheadIndex([], 'a', 0)).toBeUndefined()
    expect(typeAheadIndex(texts, '', 0)).toBeUndefined()
  })
})

describe('Neue IDs (Fortsetzen, /bg)', () => {
  it('nennt je frühere ID die Schlüssel der Zeile und ihrer Zeile „n beendet“', () => {
    const renamed = renamedKeys([session('neu', { replaces: ['alt', 'älter'] } as Partial<TestSession>), session('x')])
    expect([...renamed]).toEqual([
      ['s:alt', 's:neu'],
      ['fold:s:alt', 'fold:s:neu'],
      ['s:älter', 's:neu'],
      ['fold:s:älter', 'fold:s:neu']
    ])
    expect(renamedKeys([session('x')]).size).toBe(0)
  })

  it('zieht betroffene Schlüssel um und meldet sonst nichts', () => {
    const renamed = new Map([['s:alt', 's:neu']])
    expect(carriedKeys(new Set(['s:alt', 'f:loose']), renamed)).toEqual(new Set(['s:neu', 'f:loose']))
    expect(carriedKeys(new Set(['f:loose']), renamed)).toBeUndefined()
    expect(carriedKeys(new Set(), renamed)).toBeUndefined()
  })
})

describe('canOpenBeside (app-rahmen/39)', () => {
  it('„Daneben öffnen“ geht nur für eine Session, die sich öffnen lässt und in keinem Feld steht', () => {
    expect(canOpenBeside({ openable: true, inField: false })).toBe(true)
    expect(canOpenBeside({ openable: true, inField: true })).toBe(false)
    expect(canOpenBeside({ openable: false, inField: false })).toBe(false)
  })
})
