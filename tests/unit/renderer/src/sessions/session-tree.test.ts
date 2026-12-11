import { messagesFor } from '@src/shared/i18n'
import { entryPath } from '@src/shared/brands'
import { describe, expect, it } from 'vitest'
import {
  canOpenBeside,
  ancestorKeys,
  groupActivityWords,
  carriedKeys,
  firstOpenable,
  highlight,
  HOSTED_KEY,
  LOOSE_KEY,
  TERMINALS_KEY,
  matches,
  RECENT_ENDED_MS,
  renamedKeys,
  sessionTree,
  typeAheadIndex,
  visibleRows,
  type Expansion,
  type TreeInput,
  type TreeNode,
  type TreeSession
} from '@src/renderer/src/sessions/session-tree'
import { sid, sids } from '@tests/fakes/session-id'

const NOW = 1_000_000_000_000

type TestSession = TreeSession & { startedFrom?: string; title?: string }

const session = (id: string, extra: Partial<TestSession> = {}): TestSession =>
  ({ id: sid(id), status: 'free', archived: false, lastActivity: NOW, ...extra }) as TestSession

const ticket = (number: string, feature: string, sessions: string[], title = `Titel ${number}`) => ({
  path: entryPath(`tickets/${feature}/${number}.md`),
  feature,
  number,
  title,
  sessions: sids(...sessions)
})

const titleOf = (s: TestSession): string => s.title ?? `Session ${s.id}`

const build = (input: Partial<TreeInput<TestSession>>): TreeNode<TestSession>[] =>
  sessionTree<TestSession>(
    { sessions: [], tickets: [], features: [], titleOf, now: NOW, ...input },
    {
      loose: 'Ohne Ticket',
      hosted: 'In anderer App',
      terminals: 'Terminals'
    }
  )

/** Eine kompakte Darstellung: Art und Schlüssel, eingerückt nach Ebene. */
const outline = (nodes: readonly TreeNode<TestSession>[], depth = 0): string[] =>
  nodes.flatMap((node) => [`${'  '.repeat(depth)}${node.kind}:${node.key}`, ...outline(node.children, depth + 1)])

const sessionKeys = (nodes: readonly TreeNode<TestSession>[]): string[] =>
  nodes.flatMap((node) => [...(node.kind === 'session' ? [node.key] : []), ...sessionKeys(node.children)])

const find = (nodes: readonly TreeNode<TestSession>[], key: string): TreeNode<TestSession> | undefined => {
  for (const node of nodes) {
    if (node.key === key) return node
    const below = find(node.children, key)
    if (below) return below
  }
  return undefined
}

const features = [
  { id: 'a', title: 'Alpha' },
  { id: 'b', title: 'Beta' }
]

describe('Gruppen im Session-Baum', () => {
  it('ein Feature mit mehreren Tickets wird eine Überschrift mit Tickets nach Nummer', () => {
    const tree = build({
      sessions: [session('s1'), session('s2'), session('s3')],
      tickets: [ticket('10', 'a', ['s1']), ticket('2', 'a', ['s2']), ticket('3', 'a', ['s3'])],
      features
    })
    expect(tree).toHaveLength(1)
    expect(tree[0]).toMatchObject({ kind: 'feature', key: 'f:a', title: 'Alpha' })
    expect(tree[0]!.children.map((node) => node.kind === 'ticket' && node.ticket.number)).toEqual(['2', '3', '10'])
    expect(tree[0]!.children[0]).not.toHaveProperty('featureTitle')
  })

  it('ein Feature mit genau einem Ticket wird eine gemeinsame Ticket-Überschrift', () => {
    const tree = build({ sessions: [session('s1')], tickets: [ticket('7', 'a', ['s1'])], features })
    expect(tree).toHaveLength(1)
    expect(tree[0]).toMatchObject({ kind: 'ticket', key: 't:tickets/a/7.md', featureTitle: 'Alpha' })
    expect(outline(tree)).toEqual(['ticket:t:tickets/a/7.md', '  session:s:s1'])
  })

  it('Sessions ohne Ticket stehen unter „Ohne Ticket“ am Ende', () => {
    const tree = build({ sessions: [session('lose'), session('s1')], tickets: [ticket('1', 'a', ['s1'])], features })
    expect(tree.map((node) => node.kind)).toEqual(['ticket', 'loose'])
    expect(tree[1]).toMatchObject({ kind: 'loose', key: LOOSE_KEY, title: 'Ohne Ticket' })
    expect(LOOSE_KEY).toBe('f:loose')
    expect(sessionKeys(tree[1]!.children)).toEqual(['s:lose'])
  })

  it('Sessions ohne Ticket in einer anderen App stehen unter „In anderer App“ nach „Ohne Ticket“', () => {
    const tree = build({
      sessions: [session('app', { hostApp: 'desktop' }), session('lose'), session('code', { hostApp: 'vscode' })],
      features
    })
    expect(tree.map((node) => node.kind)).toEqual(['loose', 'hosted'])
    expect(tree[1]).toMatchObject({ kind: 'hosted', key: HOSTED_KEY, title: 'In anderer App' })
    expect(sessionKeys(tree[0]!.children)).toEqual(['s:lose'])
    expect(sessionKeys(tree[1]!.children)).toEqual(['s:app', 's:code'])
  })

  it('nur Sessions in einer anderen App: kein leeres „Ohne Ticket“', () => {
    const tree = build({ sessions: [session('app', { hostApp: 'desktop' })] })
    expect(outline(tree)).toEqual(['hosted:f:hosted', '  session:s:app'])
  })

  it('eine Session in einer anderen App mit Ticket bleibt beim Ticket', () => {
    const tree = build({
      sessions: [session('s1', { hostApp: 'desktop' })],
      tickets: [ticket('1', 'a', ['s1'])],
      features
    })
    expect(outline(tree)).toEqual(['ticket:t:tickets/a/1.md', '  session:s:s1'])
  })

  it('es zählt die oberste Session: Nachkommen bleiben unter ihr', () => {
    const tree = build({
      sessions: [
        session('lose'),
        session('kind', { hostApp: 'desktop', startedFrom: sid('lose') }),
        session('app', { hostApp: 'desktop' }),
        session('enkel', { startedFrom: sid('app') })
      ]
    })
    expect(outline(tree)).toEqual([
      'loose:f:loose',
      '  session:s:lose',
      '    session:s:kind',
      'hosted:f:hosted',
      '  session:s:app',
      '    session:s:enkel'
    ])
  })

  it('beendet, ohne andere App, steht sie wieder unter „Ohne Ticket“', () => {
    const tree = build({ sessions: [session('app', { status: 'ended', lastActivity: NOW - 1000 })] })
    expect(outline(tree)).toEqual(['loose:f:loose', '  fold:fold:f:loose', '    session:s:app'])
  })

  it('„In anderer App“ zeigt „braucht dich“ und faltet Beendete unter eigenem Schlüssel', () => {
    const tree = build({
      sessions: [
        session('wartet', { hostApp: 'desktop', status: 'needs-you' }),
        session('fertig', { hostApp: 'vscode', status: 'ended' })
      ]
    })
    expect(tree[0]).toMatchObject({ kind: 'hosted', activity: 'needs-you' })
    expect(ancestorKeys(tree, 's:fertig')).toEqual([HOSTED_KEY, `fold:${HOSTED_KEY}`])
  })

  it('ohne Sessions gibt es keinen Baum', () => {
    expect(build({ tickets: [ticket('1', 'a', ['x'])], features })).toEqual([])
  })

  it('archivierte Sessions erscheinen nie', () => {
    const tree = build({
      sessions: [session('s1', { archived: true }), session('lose', { archived: true })],
      tickets: [ticket('1', 'a', ['s1'])],
      features
    })
    expect(tree).toEqual([])
  })

  it('ein Ticket kann eine frühere ID der Session nennen (replaces)', () => {
    const tree = build({
      sessions: [session('neu', { replaces: sids('alt') })],
      tickets: [ticket('1', 'a', ['alt'])],
      features
    })
    expect(outline(tree)).toEqual(['ticket:t:tickets/a/1.md', '  session:s:neu'])
  })

  it('Features stehen in der Reihenfolge von features', () => {
    const tree = build({
      sessions: [session('s1'), session('s2'), session('s3'), session('s4')],
      tickets: [ticket('1', 'b', ['s1']), ticket('2', 'b', ['s2']), ticket('1', 'a', ['s3']), ticket('2', 'a', ['s4'])],
      features
    })
    expect(tree.map((node) => node.key)).toEqual(['f:a', 'f:b'])
  })

  it('ein unbekanntes Feature nimmt seine ID als Titel und steht hinter den bekannten', () => {
    const tree = build({
      sessions: [session('s1'), session('s2'), session('s3'), session('s4')],
      tickets: [
        ticket('1', 'zzz', ['s1']),
        ticket('2', 'zzz', ['s2']),
        ticket('1', 'b', ['s3']),
        ticket('2', 'b', ['s4'])
      ],
      features
    })
    expect(tree.map((node) => node.key)).toEqual(['f:b', 'f:zzz'])
    expect(tree[1]).toMatchObject({ kind: 'feature', title: 'zzz' })
  })

  it('ein unbekanntes Feature mit einem Ticket zeigt die ID als featureTitle', () => {
    const tree = build({ sessions: [session('s1')], tickets: [ticket('1', 'zzz', ['s1'])], features })
    expect(tree[0]).toMatchObject({ kind: 'ticket', featureTitle: 'zzz' })
  })

  it('ein Ticket ohne gezeigte Sessions erscheint nicht; die Zählung „ein Ticket“ nutzt dann die gezeigten', () => {
    const tree = build({
      sessions: [session('s1')],
      tickets: [ticket('1', 'a', ['s1']), ticket('2', 'a', ['fehlt'])],
      features
    })
    // Das zweite Ticket hat keine Session, also gibt es keinen Knoten dafür.
    expect(outline(tree)).toEqual(['ticket:t:tickets/a/1.md', '  session:s:s1'])
  })

  it('eine Session in zwei Tickets steht nur beim ersten', () => {
    const tree = build({
      sessions: [session('s1')],
      tickets: [ticket('1', 'a', ['s1']), ticket('2', 'a', ['s1'])],
      features
    })
    expect(sessionKeys(tree)).toEqual(['s:s1'])
  })
})

describe('Ketten im Session-Baum', () => {
  it('eine gestartete Session hängt unter der startenden, auch wenn sie zu einem anderen Ticket gehört', () => {
    const tree = build({
      sessions: [session('eltern'), session('kind', { startedFrom: sid('eltern') })],
      tickets: [ticket('1', 'a', ['eltern']), ticket('1', 'b', ['kind'])],
      features
    })
    expect(outline(tree)).toEqual(['ticket:t:tickets/a/1.md', '  session:s:eltern', '    session:s:kind'])
  })

  it('ohne Ticket gehört das Kind trotzdem unter das Elternteil im Ticket', () => {
    const tree = build({
      sessions: [session('eltern'), session('kind', { startedFrom: sid('eltern') })],
      tickets: [ticket('1', 'a', ['eltern'])],
      features
    })
    expect(outline(tree)).toEqual(['ticket:t:tickets/a/1.md', '  session:s:eltern', '    session:s:kind'])
  })

  it('startedFrom darf eine frühere ID des Elternteils nennen', () => {
    const tree = build({
      sessions: [session('neu', { replaces: sids('alt') }), session('kind', { startedFrom: sid('alt') })]
    })
    expect(outline(tree)).toEqual(['loose:f:loose', '  session:s:neu', '    session:s:kind'])
  })

  it('mehrstufige Ketten sind verschachtelt', () => {
    const tree = build({
      sessions: [session('a'), session('b', { startedFrom: sid('a') }), session('c', { startedFrom: sid('b') })]
    })
    expect(outline(tree)).toEqual(['loose:f:loose', '  session:s:a', '    session:s:b', '      session:s:c'])
  })

  it('ein archiviertes Elternteil fehlt, das Kind steht oben im Ticket', () => {
    const tree = build({
      sessions: [session('eltern', { archived: true }), session('kind', { startedFrom: sid('eltern') })],
      tickets: [ticket('1', 'a', ['kind'])],
      features
    })
    expect(outline(tree)).toEqual(['ticket:t:tickets/a/1.md', '  session:s:kind'])
  })

  it('ein fehlendes Elternteil lässt das Kind ohne Ticket oben unter „Ohne Ticket“ stehen', () => {
    const tree = build({ sessions: [session('kind', { startedFrom: sid('gibtsnicht') })] })
    expect(outline(tree)).toEqual(['loose:f:loose', '  session:s:kind'])
  })

  it('ein Kreis hängt nicht und beide Sessions erscheinen genau einmal', () => {
    const tree = build({
      sessions: [session('a', { startedFrom: sid('b') }), session('b', { startedFrom: sid('a') })]
    })
    const keys = sessionKeys(tree)
    expect(keys.sort()).toEqual(['s:a', 's:b'])
  })

  it('eine Session, die sich selbst startete, steht oben', () => {
    const tree = build({ sessions: [session('a', { startedFrom: sid('a') })] })
    expect(outline(tree)).toEqual(['loose:f:loose', '  session:s:a'])
  })
})

describe('Beendete im Session-Baum', () => {
  it('beendete ohne laufende Nachkommen falten sich ans Ende ihrer Ebene', () => {
    const tree = build({
      sessions: [
        session('e1', { status: 'ended' }),
        session('l1', { status: 'running' }),
        session('e2', { status: 'ended' }),
        session('l2', { status: 'running' })
      ]
    })
    expect(outline(tree)).toEqual([
      'loose:f:loose',
      '  session:s:l1',
      '  session:s:l2',
      '  fold:fold:f:loose',
      '    session:s:e1',
      '    session:s:e2'
    ])
  })

  it('der Schlüssel der Faltung hängt am Schlüssel der Ebene', () => {
    const tree = build({
      sessions: [session('s1'), session('e', { status: 'ended', startedFrom: sid('s1') })],
      tickets: [ticket('1', 'a', ['s1'])],
      features
    })
    expect(find(tree, 'fold:s:s1')).toMatchObject({ kind: 'fold' })
    const tree2 = build({
      sessions: [session('s1'), session('e', { status: 'ended' })],
      tickets: [ticket('1', 'a', ['s1', 'e'])],
      features
    })
    expect(find(tree2, 'fold:t:tickets/a/1.md')).toMatchObject({ kind: 'fold' })
  })

  it('eine beendete Session mit laufendem Nachkommen bleibt sichtbar', () => {
    const tree = build({
      sessions: [session('alt', { status: 'ended' }), session('neu', { status: 'running', startedFrom: sid('alt') })]
    })
    expect(outline(tree)).toEqual(['loose:f:loose', '  session:s:alt', '    session:s:neu'])
  })

  it('ein laufender Enkel hält die ganze Kette sichtbar', () => {
    const tree = build({
      sessions: [
        session('a', { status: 'ended' }),
        session('b', { status: 'ended', startedFrom: sid('a') }),
        session('c', { status: 'free', startedFrom: sid('b') })
      ]
    })
    expect(outline(tree)).toEqual(['loose:f:loose', '  session:s:a', '    session:s:b', '      session:s:c'])
  })

  it('eine beendete Kette ohne Laufende faltet sich je Ebene', () => {
    const tree = build({
      sessions: [session('a', { status: 'ended' }), session('b', { status: 'ended', startedFrom: sid('a') })]
    })
    expect(outline(tree)).toEqual([
      'loose:f:loose',
      '  fold:fold:f:loose',
      '    session:s:a',
      '      fold:fold:s:a',
      '        session:s:b'
    ])
  })

  it('lange beendete fehlen, außer sie haben einen laufenden Nachkommen', () => {
    const old = NOW - RECENT_ENDED_MS - 1
    const tree = build({
      sessions: [
        session('alt', { status: 'ended', lastActivity: old }),
        session('grenze', { status: 'ended', lastActivity: NOW - RECENT_ENDED_MS }),
        session('mit', { status: 'ended', lastActivity: old }),
        session('kind', { status: 'running', startedFrom: sid('mit') })
      ]
    })
    const keys = sessionKeys(tree)
    expect(keys).not.toContain('s:alt')
    expect(keys).toContain('s:grenze')
    expect(keys).toEqual(expect.arrayContaining(['s:mit', 's:kind']))
  })

  it('Überschriften zeigen braucht dich, wenn irgendeine Session darunter dich braucht', () => {
    const tree = build({
      sessions: [session('s1', { status: 'needs-you' }), session('s2', { status: 'ended' })],
      tickets: [ticket('1', 'a', ['s1']), ticket('2', 'a', ['s2'])],
      features
    })
    expect(tree[0]).toMatchObject({ kind: 'feature', activity: 'needs-you' })
    expect(find(tree, 't:tickets/a/1.md')).toMatchObject({ activity: 'needs-you' })
    expect(find(tree, 't:tickets/a/2.md')).toMatchObject({ activity: undefined })
  })

  it('die Aktivität findet Sessions in einer Faltung und tiefer unten', () => {
    // In der Faltung: eine beendete braucht dich nicht, aber der Status zählt, wie er ist.
    const folded = build({ sessions: [session('e', { status: 'needs-you' }), session('x', { status: 'ended' })] })
    expect(folded[0]).toMatchObject({ kind: 'loose', activity: 'needs-you' })

    const deep = build({
      sessions: [
        session('a', { status: 'ended' }),
        session('b', { startedFrom: sid('a'), status: 'ended' }),
        session('c', { startedFrom: sid('b'), status: 'needs-you' })
      ],
      tickets: [ticket('1', 'a', ['a'])],
      features
    })
    expect(deep[0]).toMatchObject({ kind: 'ticket', activity: 'needs-you' })

    const endedHidden = build({
      sessions: [session('a', { status: 'ended' }), session('b', { status: 'ended', startedFrom: sid('a') })]
    })
    expect(endedHidden[0]).toMatchObject({ activity: undefined })
  })

  it('Überschriften zeigen läuft, wenn darunter eine Session läuft, auch tief unten', () => {
    const tree = build({
      sessions: [
        session('a', { status: 'ended' }),
        session('b', { startedFrom: sid('a'), status: 'running' }),
        session('c', { status: 'ended' })
      ],
      tickets: [ticket('1', 'a', ['a']), ticket('2', 'a', ['c'])],
      features
    })
    expect(tree[0]).toMatchObject({ kind: 'feature', activity: 'running' })
    expect(find(tree, 't:tickets/a/1.md')).toMatchObject({ activity: 'running' })
    expect(find(tree, 't:tickets/a/2.md')).toMatchObject({ activity: undefined })
  })

  it('braucht dich geht vor frei vor läuft, wie im Raster; nur Beendete zeigen keinen Punkt', () => {
    const both = build({ sessions: [session('a', { status: 'running' }), session('b', { status: 'needs-you' })] })
    expect(both[0]).toMatchObject({ kind: 'loose', activity: 'needs-you' })
    const runningAndFree = build({ sessions: [session('a', { status: 'running' }), session('b')] })
    expect(runningAndFree[0]).toMatchObject({ kind: 'loose', activity: 'free' })
    const idle = build({ sessions: [session('a'), session('b', { status: 'ended' })] })
    expect(idle[0]).toMatchObject({ kind: 'loose', activity: 'free' })
    const ended = build({ sessions: [session('b', { status: 'ended' })] })
    expect(ended[0]).toMatchObject({ kind: 'loose', activity: undefined })
  })

  it('auch „In anderer App“ zeigt, dass dort etwas läuft', () => {
    const tree = build({ sessions: [session('h', { status: 'running', hostApp: 'vscode' })] })
    expect(tree[0]).toMatchObject({ kind: 'hosted', activity: 'running' })
  })

  it('groupActivityWords nennt je Status die Zahl in der Sprache der App', () => {
    const tree = build({
      sessions: [
        session('f'),
        session('a', { status: 'needs-you' }),
        session('b', { status: 'running' }),
        session('c', { status: 'running' })
      ]
    })
    expect(groupActivityWords(tree[0]!, messagesFor('de'))).toEqual(['1 braucht dich', '1 frei', '2 laufen'])
    expect(groupActivityWords(tree[0]!, messagesFor('en'))).toEqual(['1 needs you', '1 ready', '2 running'])
    const ended = build({ sessions: [session('a', { status: 'ended' })] })
    expect(groupActivityWords(ended[0]!, messagesFor('de'))).toEqual([])
  })

  it('sortiert je Ebene wie im Raster: braucht dich, frei, läuft; sonst bleibt die Reihenfolge', () => {
    const tree = build({
      sessions: [
        session('frei1'),
        session('laeuft', { status: 'running' }),
        session('frei2'),
        session('wartet', { status: 'needs-you' }),
        session('eltern', { status: 'running' }),
        session('kind', { startedFrom: sid('eltern'), status: 'needs-you' })
      ]
    })
    // „eltern“ läuft selbst, aber ein Kind braucht dich: Es zählt das Dringendste darunter.
    expect(tree[0]!.children.map((node) => node.key)).toEqual([
      's:wartet',
      's:eltern',
      's:frei1',
      's:frei2',
      's:laeuft'
    ])
  })
})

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

const sessionIdOf = (node: TreeNode<TestSession> | undefined): string | undefined =>
  node?.kind === 'session' ? node.session.id : undefined

describe('Vorfahren und erste Session', () => {
  const tree = build({
    sessions: [session('s1'), session('s2', { startedFrom: sid('s1') }), session('s3'), session('lose')],
    tickets: [ticket('1', 'a', ['s1']), ticket('2', 'a', ['s3'])],
    features
  })
  const closed: Expansion = { collapsed: new Set(), openFolds: new Set(), searching: false }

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

  it('firstOpenable ist die erste Session in Baumfolge', () => {
    expect(sessionIdOf(firstOpenable(visibleRows(tree, closed)))).toBe('s1')
  })

  it('firstOpenable überspringt Überschriften und zugeklappte Sessions bleiben sichtbar', () => {
    const rows = visibleRows(tree, { ...closed, collapsed: new Set(['f:a']) })
    expect(sessionIdOf(firstOpenable(rows))).toBe('lose')
  })

  it('firstOpenable ist undefined ohne Sessions in den Zeilen', () => {
    expect(firstOpenable([])).toBeUndefined()
    const onlyHeading = visibleRows(tree, { ...closed, collapsed: new Set(['f:a', LOOSE_KEY]) })
    expect(firstOpenable(onlyHeading)).toBeUndefined()
  })
})

describe('Gruppe „Terminals“ (terminal/45)', () => {
  const shells = [
    { id: '1', title: 'Terminal · Minimap', ended: false },
    { id: '2', title: 'npm run dev', ended: true }
  ]

  it('ohne Shells gibt es die Gruppe nicht', () => {
    expect(outline(build({ sessions: [session('a')] }))).toEqual([`loose:${LOOSE_KEY}`, '  session:s:a'])
    expect(outline(build({ sessions: [session('a')], shells: [] }))).toEqual([`loose:${LOOSE_KEY}`, '  session:s:a'])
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

  it('die Suche findet Shells nach Titel, ohne Groß- und Kleinschreibung', () => {
    const tree = build({ sessions: [session('a', { title: 'Etwas anderes' })], shells, query: 'NPM' })
    expect(outline(tree)).toEqual([`terminals:${TERMINALS_KEY}`, '  shell:sh:2'])
    const row = find(tree, 'sh:2')
    expect(row?.kind === 'shell' && row.hit).toBe(true)
  })

  it('passt keine Shell, fehlt die Gruppe; ihr Name allein ist kein Treffer', () => {
    expect(outline(build({ shells, query: 'Terminals' }))).toEqual([])
    expect(outline(build({ shells, query: 'nichts' }))).toEqual([])
  })

  it('zuklappen wie die anderen Gruppen; firstOpenable findet auch eine Shell', () => {
    const tree = build({ shells })
    const open: Expansion = { collapsed: new Set(), openFolds: new Set(), searching: false }
    expect(visibleRows(tree, open).map(({ node, expanded }) => [node.key, expanded])).toEqual([
      [TERMINALS_KEY, true],
      ['sh:1', undefined],
      ['sh:2', undefined]
    ])
    expect(visibleRows(tree, { ...open, collapsed: new Set([TERMINALS_KEY]) })).toHaveLength(1)
    expect(firstOpenable(visibleRows(tree, open))?.key).toBe('sh:1')
  })
})

describe('Markieren des Gesuchten', () => {
  const marked = (text: string, query: string): string =>
    highlight(text, query)
      .map((part) => (part.hit ? `[${part.text}]` : part.text))
      .join('')

  it('markiert die erste Stelle ohne Groß- und Kleinschreibung', () => {
    expect(marked('Datei löschen, Datei', 'DATEI')).toBe('[Datei] löschen, Datei')
    expect(highlight('Abc', 'b')).toEqual([
      { text: 'A', hit: false },
      { text: 'b', hit: true },
      { text: 'c', hit: false }
    ])
  })

  it('ohne Suche oder ohne Treffer bleibt der Text ein Stück', () => {
    expect(highlight('Abc', '')).toEqual([{ text: 'Abc', hit: false }])
    expect(highlight('Abc', '   ')).toEqual([{ text: 'Abc', hit: false }])
    expect(highlight('Abc', undefined)).toEqual([{ text: 'Abc', hit: false }])
    expect(highlight('Abc', 'x')).toEqual([{ text: 'Abc', hit: false }])
  })

  it('Sonderzeichen gelten wörtlich', () => {
    expect(marked('Fix (a) [b] \\x *c*', '(a) [b]')).toBe('Fix [(a) [b]] \\x *c*')
    expect(marked('Fix (a) [b] \\x *c*', '\\x *')).toBe('Fix (a) [b] [\\x *]c*')
    expect(marked('a.b', '.')).toBe('a[.]b')
  })

  it('bleibt auf den Zeichen des Originals, auch wenn Kleinschreibung sie verlängert', () => {
    // „İ“ wird klein zu zwei Zeichen.
    expect(marked('İstanbul Test', 'test')).toBe('İstanbul [Test]')
    expect(marked('xİy', 'y')).toBe('xİ[y]')
    expect(marked('Emoji 🙂 Ende', 'ende')).toBe('Emoji 🙂 [Ende]')
    expect(marked('Emoji 🙂 Ende', '🙂')).toBe('Emoji [🙂] Ende')
  })

  it('passt zu matches: was matches findet, markiert highlight', () => {
    for (const [text, query] of [
      ['Größe ändern', 'GRÖSSE'],
      ['Größe ändern', 'größe'],
      ['ÄÖÜ', 'äöü']
    ] as const) {
      expect(highlight(text, query).some((part) => part.hit)).toBe(matches(text, query))
    }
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
