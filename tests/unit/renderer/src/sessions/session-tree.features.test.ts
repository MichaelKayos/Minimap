import { entryPath } from '@src/shared/brands'
import { describe, expect, it } from 'vitest'
import {
  LOOSE_KEY,
  sessionTree,
  visibleRows,
  type TreeInput,
  type TreeNode,
  type TreeSession
} from '@src/renderer/src/sessions/session-tree'
import { linkableRow, linkTargetOf } from '@src/renderer/src/sessions/session-tree-link'
import { sid, sids } from '@tests/fakes/session-id'

const NOW = 1_000_000_000_000

type TestSession = TreeSession & { title?: string }

const session = (id: string, extra: Partial<TestSession> = {}): TestSession =>
  ({ id: sid(id), status: 'free', archived: false, lastActivity: NOW, ...extra }) as TestSession

const ticket = (number: string, feature: string, sessions: string[]) => ({
  path: entryPath(`tickets/${feature}/${number}.md`),
  feature,
  number,
  title: `Titel ${number}`,
  sessions: sids(...sessions)
})

const build = (input: Partial<TreeInput<TestSession>>): TreeNode<TestSession>[] =>
  sessionTree<TestSession>(
    { sessions: [], tickets: [], features: [], titleOf: (s) => s.title ?? `Session ${s.id}`, now: NOW, ...input },
    { loose: 'Ohne Ticket', hosted: 'In anderer App', terminals: 'Terminals' }
  )

const outline = (nodes: readonly TreeNode<TestSession>[], depth = 0): string[] =>
  nodes.flatMap((node) => [`${'  '.repeat(depth)}${node.kind}:${node.key}`, ...outline(node.children, depth + 1)])

describe('Sessions am Feature im Session-Baum (sessions/54)', () => {
  it('stehen direkt unter der Überschrift des Features, vor seinen Tickets', () => {
    const nodes = build({
      sessions: [session('a'), session('b'), session('c'), session('d')],
      features: [{ id: 'alpha', title: 'Alpha', sessions: sids('c', 'a') }],
      tickets: [ticket('02', 'alpha', ['b']), ticket('01', 'alpha', ['d'])]
    })
    expect(outline(nodes)).toEqual([
      'feature:f:alpha',
      '  session:s:a',
      '  session:s:c',
      '  ticket:t:tickets/alpha/01.md',
      '    session:s:d',
      '  ticket:t:tickets/alpha/02.md',
      '    session:s:b'
    ])
    expect(nodes[0]).toMatchObject({ kind: 'feature', feature: 'alpha', title: 'Alpha' })
  })

  it('ein Feature nur mit eigenen Sessions wird eine Überschrift', () => {
    const nodes = build({ sessions: [session('a')], features: [{ id: 'alpha', title: 'Alpha', sessions: sids('a') }] })
    expect(outline(nodes)).toEqual(['feature:f:alpha', '  session:s:a'])
  })

  it('mit eigenen Sessions zeigt auch ein Feature mit einem Ticket seine Überschrift; ohne bleibt es beim Ticket', () => {
    const tickets = [ticket('01', 'alpha', ['b'])]
    const sessions = [session('a'), session('b')]
    expect(
      outline(build({ sessions, tickets, features: [{ id: 'alpha', title: 'Alpha', sessions: sids('a') }] }))
    ).toEqual(['feature:f:alpha', '  session:s:a', '  ticket:t:tickets/alpha/01.md', '    session:s:b'])
    const alone = build({ sessions, tickets, features: [{ id: 'alpha', title: 'Alpha', sessions: [] }] })
    expect(alone[0]).toMatchObject({ kind: 'ticket', featureTitle: 'Alpha' })
  })

  it('an Ticket und Feature zugleich steht die Session beim Ticket', () => {
    const nodes = build({
      sessions: [session('a')],
      features: [
        { id: 'alpha', title: 'Alpha', sessions: sids('a') },
        { id: 'beta', title: 'Beta', sessions: sids('a') }
      ],
      tickets: [ticket('01', 'alpha', ['a']), ticket('02', 'alpha', [])]
    })
    expect(outline(nodes)).toEqual(['ticket:t:tickets/alpha/01.md', '  session:s:a'])
  })

  it('an zwei Features steht die Session beim ersten', () => {
    const nodes = build({
      sessions: [session('a')],
      features: [
        { id: 'alpha', title: 'Alpha', sessions: sids('a') },
        { id: 'beta', title: 'Beta', sessions: sids('a') }
      ]
    })
    expect(outline(nodes)).toEqual(['feature:f:alpha', '  session:s:a'])
  })

  it('findet ihr Feature über eine frühere ID (replaces)', () => {
    const nodes = build({
      sessions: [session('neu', { replaces: sids('alt') })],
      features: [{ id: 'alpha', title: 'Alpha', sessions: sids('alt') }]
    })
    expect(outline(nodes)).toEqual(['feature:f:alpha', '  session:s:neu'])
  })

  it('Features stehen in der Reihenfolge von features, auch gemischt mit Ticket-Features', () => {
    const nodes = build({
      sessions: [session('a'), session('b'), session('c')],
      features: [
        { id: 'alpha', title: 'Alpha', sessions: sids('a') },
        { id: 'beta', title: 'Beta' },
        { id: 'gamma', title: 'Gamma', sessions: sids('c') }
      ],
      tickets: [ticket('01', 'beta', ['b']), ticket('02', 'beta', [])]
    })
    expect(nodes.map(({ key }) => key)).toEqual(['f:alpha', 't:tickets/beta/01.md', 'f:gamma'])
  })

  it('Beendete am Feature falten sich vor den Tickets; „braucht dich“ zählt sie mit', () => {
    const nodes = build({
      sessions: [session('a', { status: 'ended' }), session('b', { status: 'needs-you' }), session('c')],
      features: [{ id: 'alpha', title: 'Alpha', sessions: sids('a', 'b') }],
      tickets: [ticket('01', 'alpha', ['c'])]
    })
    expect(outline(nodes)).toEqual([
      'feature:f:alpha',
      '  session:s:b',
      '  fold:fold:f:alpha',
      '    session:s:a',
      '  ticket:t:tickets/alpha/01.md',
      '    session:s:c'
    ])
    expect(nodes[0]).toMatchObject({ activity: 'needs-you' })
  })

  it('die Suche nach dem Feature zeigt alle seine Sessions, die nach einer Session nur sie', () => {
    const input = {
      sessions: [session('a', { title: 'Erste' }), session('b', { title: 'Zweite' })],
      features: [{ id: sid('alpha'), title: 'Alpha', sessions: sids('a', 'b') }]
    }
    expect(outline(build({ ...input, query: 'alpha' }))).toEqual(['feature:f:alpha', '  session:s:a', '  session:s:b'])
    expect(outline(build({ ...input, query: 'zweite' }))).toEqual(['feature:f:alpha', '  session:s:b'])
    expect(build({ ...input, query: 'nichts' })).toEqual([])
  })

  it('Nachkommen bleiben unter ihrer startenden Session, auch wenn sie am Feature hängen', () => {
    const nodes = build({
      sessions: [session('a'), session('kind', { startedFrom: sid('a') })],
      features: [{ id: 'alpha', title: 'Alpha', sessions: sids('kind') }]
    })
    expect(outline(nodes)).toEqual([`loose:${LOOSE_KEY}`, '  session:s:a', '    session:s:kind'])
  })
})

describe('Verknüpfen durch Ziehen (sessions/54, sessions/55)', () => {
  const nodes = build({
    sessions: [
      session('frei'),
      session('fertig', { status: 'ended' }),
      session('kind', { startedFrom: sid('frei') }),
      session('am-ticket'),
      session('app', { hostApp: 'desktop' }),
      session('auch-am-ticket')
    ],
    features: [{ id: 'alpha', title: 'Alpha' }],
    tickets: [ticket('01', 'alpha', ['am-ticket']), ticket('02', 'alpha', ['auch-am-ticket'])]
  })
  const rows = visibleRows(nodes, { collapsed: new Set(), openFolds: new Set([`fold:${LOOSE_KEY}`]), searching: false })
  const row = (key: string) => rows.find(({ node }) => node.key === key)!

  it('ziehen lassen sich alle obersten Sessions, auch verknüpfte, beendete und die in anderer App', () => {
    expect(linkableRow(row('s:frei'))).toBe(true)
    expect(linkableRow(row('s:fertig'))).toBe(true)
    expect(linkableRow(row('s:app'))).toBe(true)
    expect(linkableRow(row('s:am-ticket'))).toBe(true)
    expect(linkableRow(row('s:kind'))).toBe(false)
    expect(linkableRow(row(LOOSE_KEY))).toBe(false)
  })

  it('aufnehmen: Ticket-Zeilen ans Ticket, Feature-Überschriften ans Feature, „Ohne Ticket“ löst, sonst nichts', () => {
    expect(linkTargetOf(row('t:tickets/alpha/01.md').node)).toEqual({ kind: 'ticket', path: 'tickets/alpha/01.md' })
    expect(linkTargetOf(row('f:alpha').node)).toEqual({ kind: 'feature', id: 'alpha' })
    expect(linkTargetOf(row(LOOSE_KEY).node)).toEqual({ kind: 'none' })
    expect(linkTargetOf(row('s:frei').node)).toBeUndefined()
  })
})
