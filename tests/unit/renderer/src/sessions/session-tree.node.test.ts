import { describe, expect, it } from 'vitest'
import { ancestorKeys, HOSTED_KEY, LOOSE_KEY, RECENT_ENDED_MS } from '@src/renderer/src/sessions/session-tree'
import { sid, sids } from '@tests/fakes/session-id'
import { NOW, build, features, find, outline, session, sessionKeys, ticket } from './session-tree.testutil'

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

  it('mit dem Filter „beendet“ stehen Beendete ohne Zeile „n beendet“ hinter den laufenden (app-rahmen/72)', () => {
    const tree = build({
      sessions: [session('alt', { status: 'ended', lastActivity: NOW - 1000 }), session('neu', { status: 'running' })],
      foldEnded: false
    })
    expect(outline(tree)).toEqual(['loose:f:loose', '  session:s:neu', '  session:s:alt'])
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
})
