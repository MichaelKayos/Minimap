import { describe, expect, it } from 'vitest'
import { flatSessionList, FLAT_FOLD_KEY } from '@src/renderer/src/sessions/session-flat-list'
import { ancestorKeys, type TreeInput, type TreeNode } from '@src/renderer/src/sessions/session-tree'
import { sid, sids } from '@tests/fakes/session-id'
import { NOW, features, outline, session, ticket, type TestSession } from './session-tree.testutil'

const titleOf = (s: TestSession): string => s.title ?? `Session ${s.id}`
const flat = (input: Partial<TreeInput<TestSession>>): TreeNode<TestSession>[] =>
  flatSessionList<TestSession>(
    { sessions: [], tickets: [], features: [], titleOf, now: NOW, ...input },
    { loose: 'Ohne Ticket', hosted: 'In anderer App', terminals: 'Terminals' }
  )
const minutesAgo = (minutes: number): number => NOW - minutes * 60_000

describe('Session-Liste ohne Gruppierung (app-rahmen/73)', () => {
  it('ordnet braucht dich vor läuft vor frei, darin die jüngste Aktivität zuerst', () => {
    const nodes = flat({
      sessions: [
        session('frei-alt', { status: 'free', lastActivity: minutesAgo(30) }),
        session('läuft', { status: 'running', lastActivity: minutesAgo(50) }),
        session('frei-neu', { status: 'free', lastActivity: minutesAgo(1) }),
        session('braucht-alt', { status: 'needs-you', lastActivity: minutesAgo(90) }),
        session('braucht-neu', { status: 'needs-you', lastActivity: minutesAgo(5) })
      ]
    })
    expect(outline(nodes)).toEqual([
      'session:s:braucht-neu',
      'session:s:braucht-alt',
      'session:s:läuft',
      'session:s:frei-neu',
      'session:s:frei-alt'
    ])
  })

  it('stellt eine Session ohne Status hinter die freien', () => {
    const nodes = flat({ sessions: [session('ohne', { status: undefined }), session('frei')] })
    expect(outline(nodes)).toEqual(['session:s:frei', 'session:s:ohne'])
  })

  it('fasst die beendeten am Ende zu „n beendet“ zusammen, jüngste zuerst; die Terminals stehen danach', () => {
    const nodes = flat({
      sessions: [
        session('alt', { status: 'ended', lastActivity: minutesAgo(60) }),
        session('frei'),
        session('neu', { status: 'ended', lastActivity: minutesAgo(2) })
      ],
      shells: [{ id: 'sh1', title: 'zsh', ended: false }]
    })
    expect(outline(nodes)).toEqual([
      'session:s:frei',
      `fold:${FLAT_FOLD_KEY}`,
      `  session:s:neu`,
      `  session:s:alt`,
      'terminals:f:terminals',
      '  shell:sh:sh1'
    ])
  })

  it('mit dem Filter „beendet“ stehen die beendeten gleich in der Liste, ohne „n beendet“', () => {
    const nodes = flat({
      sessions: [session('ende', { status: 'ended' }), session('frei')],
      foldEnded: false
    })
    expect(outline(nodes)).toEqual(['session:s:frei', 'session:s:ende'])
  })

  it('zeigt nur, was der Baum zeigt: ohne archivierte und alte beendete', () => {
    const nodes = flat({
      sessions: [
        session('archiv', { archived: true }),
        session('uralt', { status: 'ended', lastActivity: NOW - 8 * 24 * 60 * 60 * 1000 }),
        session('frei')
      ]
    })
    expect(outline(nodes)).toEqual(['session:s:frei'])
  })

  it('stellt gestartete Sessions flach mit in die Liste, ohne Feature- und Ticketzeilen', () => {
    const nodes = flat({
      sessions: [
        session('eltern', { status: 'free', lastActivity: minutesAgo(10) }),
        session('kind', { status: 'running', startedFrom: sid('eltern'), lastActivity: minutesAgo(1) })
      ],
      tickets: [ticket('12', 'a', ['eltern'])],
      features
    })
    expect(outline(nodes)).toEqual(['session:s:kind', 'session:s:eltern'])
  })

  it('nennt je Session Feature und Ticketnummer, gestartete wie ihre oberste Session', () => {
    const nodes = flat({
      sessions: [
        session('t'),
        session('kind', { startedFrom: sid('t') }),
        session('f'),
        session('lose'),
        session('fremd', { hostApp: 'vscode' } as Partial<TestSession>)
      ],
      tickets: [ticket('12', 'a', ['t'])],
      features: [features[0]!, { id: 'b', title: 'Beta', sessions: sids('f') }]
    })
    const where = Object.fromEntries(
      nodes.flatMap((node) => (node.kind === 'session' ? [[node.session.id, node.where]] : []))
    )
    expect(where).toEqual({
      t: { feature: 'Alpha', ticket: '12' },
      kind: { feature: 'Alpha', ticket: '12' },
      f: { feature: 'Beta' },
      lose: undefined,
      fremd: undefined
    })
  })

  it('deckt eine beendete Session unter „n beendet“ auf (Mod+Shift+A)', () => {
    const nodes = flat({ sessions: [session('frei'), session('ende', { status: 'ended' })] })
    expect(ancestorKeys(nodes, 's:ende')).toEqual([FLAT_FOLD_KEY])
    expect(ancestorKeys(nodes, 's:frei')).toEqual([])
  })
})
