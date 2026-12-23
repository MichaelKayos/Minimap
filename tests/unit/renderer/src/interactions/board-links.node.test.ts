// Ticket 19 (Q44): Automatische und manuelle Verknüpfungen erscheinen an Feature und Ticket; die Auswahl bietet
// nur an, was noch nicht verknüpft ist.
import { describe, expect, it } from 'vitest'
import type { SessionId } from '@src/shared/brands'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { Feature, Ticket } from '@src/shared/workflow/model'
import {
  linkChoices,
  linkedAtFeature,
  linkedAtTicket,
  linksOfItem,
  targetLabel
} from '@src/renderer/src/interactions/board-links'

const sid = (id: string) => id as SessionId
const item = (interactionId: string, sessionId: string) =>
  ({ interactionId, sessionId: sid(sessionId), version: 1, state: 'pending' }) as unknown as FrameItem

const ticket = (feature: string, number: string, sessions: string[] = [], status = 'ready-for-agent') =>
  ({
    path: `.scratch/${feature}/issues/${number}-t.md`,
    feature,
    number,
    title: `Ticket ${number}`,
    status,
    sessions: sessions.map(sid)
  }) as unknown as Ticket
const feature = (id: string, sessions: string[] = []) =>
  ({ id, title: `Feature ${id}`, sessions: sessions.map(sid), sunset: false }) as unknown as Feature

const tickets = [ticket('board', '19', ['s1']), ticket('board', '20'), ticket('andere', '01')]
const features = [feature('board'), feature('andere', ['s3'])]
const board = { tickets, features }

describe('Verknüpfungen an Feature und Ticket (Ticket 19)', () => {
  const auto = item('i1', 's1')
  const manual = item('i2', 's2')
  const viaFeature = item('i3', 's3')
  const items = [auto, manual, viaFeature, item('i4', 's4')]
  const stored = { i2: [{ kind: 'ticket', path: '.scratch/board/issues/20-t.md' }] } as const

  it('zählt nach `/bg` die frühere ID der Session wie die heutige', () => {
    // Das Ticket trägt noch s1, die Interaktion gehört der neuen Session s5, die s1 ersetzt.
    const moved = item('i5', 's5')
    const sessions = [{ id: sid('s5'), replaces: [sid('s1')] }]
    expect(linksOfItem(moved, undefined, { ...board, sessions })).toEqual([
      { target: { kind: 'ticket', path: '.scratch/board/issues/19-t.md' }, source: 'auto' }
    ])
    expect(linksOfItem(moved, undefined, board)).toEqual([])
    // Umgekehrt: Die Interaktion trägt die frühere ID, das Ticket die heutige.
    const old = item('i6', 's7')
    const now = {
      ...board,
      tickets: [ticket('board', '21', ['s8'])],
      sessions: [{ id: sid('s8'), replaces: [sid('s7')] }]
    }
    expect(linksOfItem(old, undefined, now)).toHaveLength(1)
  })

  it('zeigt am Ticket die automatische und die von Hand, jede mit ihrer Art', () => {
    expect(linkedAtTicket(items, stored, board, '.scratch/board/issues/19-t.md')).toEqual([
      { item: auto, source: 'auto' }
    ])
    expect(linkedAtTicket(items, stored, board, '.scratch/board/issues/20-t.md')).toEqual([
      { item: manual, source: 'manual' }
    ])
  })

  it('zeigt am Feature die seiner Tickets und die am Feature selbst', () => {
    expect(linkedAtFeature(items, stored, board, 'board').map(({ item: one }) => one.interactionId)).toEqual([
      'i1',
      'i2'
    ])
    expect(linkedAtFeature(items, stored, board, 'andere')).toEqual([{ item: viaFeature, source: 'auto' }])
  })

  it('nennt Ziele mit Feature, Nummer und Titel; ein verschwundenes Ticket als Pfad', () => {
    expect(targetLabel({ kind: 'ticket', path: '.scratch/board/issues/19-t.md' }, board)).toEqual({
      feature: 'Feature board',
      number: '19',
      title: 'Ticket 19'
    })
    expect(targetLabel({ kind: 'feature', feature: 'andere' }, board)).toMatchObject({ title: 'Feature andere' })
    expect(targetLabel({ kind: 'ticket', path: '.scratch/weg/issues/07-x.md' }, board)).toEqual({
      feature: 'weg',
      title: '.scratch/weg/issues/07-x.md'
    })
  })

  it('bietet zum Verknüpfen nur an, was noch nicht verknüpft ist', () => {
    const links = linksOfItem(auto, [{ kind: 'feature', feature: 'andere' }], board)
    const groups = linkChoices(features, tickets, links, '')
    expect(
      groups.map((group) => [group.feature.id, group.offerFeature, group.tickets.map((one) => one.number)])
    ).toEqual([
      ['board', true, ['20']],
      ['andere', false, ['01']]
    ])
  })
})
