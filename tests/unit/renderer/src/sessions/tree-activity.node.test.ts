import { entryPath } from '@src/shared/brands'
import { messagesFor } from '@src/shared/i18n'
import { describe, expect, it } from 'vitest'
import { groupActivityWords } from '@src/renderer/src/sessions/tree-activity'
import { sessionTree, type TreeInput, type TreeNode, type TreeSession } from '@src/renderer/src/sessions/session-tree'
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

const features = [
  { id: 'a', title: 'Alpha' },
  { id: 'b', title: 'Beta' }
]

const build = (input: Partial<TreeInput<TestSession>>): TreeNode<TestSession>[] =>
  sessionTree<TestSession>(
    { sessions: [], tickets: [], features: [], titleOf: (s) => s.title ?? `Session ${s.id}`, now: NOW, ...input },
    { loose: 'Ohne Ticket', hosted: 'In anderer App', terminals: 'Terminals' }
  )

const find = (nodes: readonly TreeNode<TestSession>[], key: string): TreeNode<TestSession> | undefined => {
  for (const node of nodes) {
    if (node.key === key) return node
    const below = find(node.children, key)
    if (below) return below
  }
  return undefined
}

describe('Aktivität und Reihenfolge im Session-Baum', () => {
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
