import { describe, expect, it } from 'vitest'
import {
  attentionAnnouncement,
  newlyNeeding,
  tabNeedsYou,
  tabNeedsYouWord
} from '@src/renderer/src/frame/tab-attention'
import { split, single } from '@src/renderer/src/frame/layout'
import type { View } from '@src/renderer/src/frame/view-history'
import { messagesFor } from '@src/shared/i18n'
import { paneIdOf } from '@src/shared/pane'
import { sid } from '@tests/fakes/session-id'
import { session } from '@tests/unit/builders'

const de = messagesFor('de')
const en = messagesFor('en')
const content = (id: string) => ({ kind: 'session' as const, id: sid(id), reading: false })
/** Ein Workspace mit je einem Feld je Session, nebeneinander. */
const open = (...ids: string[]): View => ({
  kind: 'open',
  layout: ids
    .slice(1)
    .reduce(
      (layout, id, at) => split(layout, paneIdOf(at + 1), 'right', paneIdOf(at + 2), content(id)),
      single(paneIdOf(1), content(ids[0]!))
    )
})

describe('tabNeedsYou (app-rahmen/97)', () => {
  const sessions = [
    session({ id: 'a', status: 'needs-you' }),
    session({ id: 'b', status: 'needs-you' }),
    session({ id: 'c', status: 'running' }),
    session({ id: 'd', status: 'needs-you', archived: true }),
    session({ id: 'a', status: 'needs-you' })
  ]

  it('zählt die Sessions in den Feldern des Tabs, die dich brauchen', () => {
    expect(tabNeedsYou(open('a', 'b'), sessions)).toBe(2)
  })

  it('zählt keine laufende, archivierte oder unbekannte Session und jede nur einmal', () => {
    expect(tabNeedsYou(open('a', 'c', 'd', 'x'), sessions)).toBe(1)
  })

  it('zählt nichts an einer Seite und solange die Sessions nicht geladen sind', () => {
    expect(tabNeedsYou({ kind: 'archive' }, sessions)).toBe(0)
    expect(tabNeedsYou(open('a'), undefined)).toBe(0)
  })
})

describe('tabNeedsYouWord', () => {
  it('sagt „braucht dich“ für eine Session, „2 brauchen dich“ für mehrere, nichts ohne', () => {
    expect(tabNeedsYouWord(0, de)).toBe('')
    expect(tabNeedsYouWord(1, de)).toBe('braucht dich')
    expect(tabNeedsYouWord(2, de)).toBe('2 brauchen dich')
    expect(tabNeedsYouWord(1, en)).toBe('needs you')
    expect(tabNeedsYouWord(3, en)).toBe('3 need you')
  })
})

describe('newlyNeeding', () => {
  it('nennt die Tabs im Hintergrund, die eben begonnen haben, dich zu brauchen', () => {
    const before = new Map([
      [1, 0],
      [2, 0],
      [3, 1]
    ])
    const now = new Map([
      [1, 1],
      [2, 2],
      [3, 2]
    ])
    expect(newlyNeeding(before, now, 2)).toEqual([1])
  })

  it('sagt beim ersten Laden nichts und nichts für einen neuen Tab', () => {
    expect(newlyNeeding(undefined, new Map([[1, 1]]), 2)).toEqual([])
    expect(
      newlyNeeding(
        new Map([[2, 0]]),
        new Map([
          [1, 1],
          [2, 0]
        ]),
        2
      )
    ).toEqual([])
  })

  it('ein neuer Tab zählt ab seinem ersten Wert als bekannt (app-rahmen/97)', () => {
    const appeared = new Map([
      [1, 0],
      [2, 0]
    ])
    expect(newlyNeeding(new Map([[1, 0]]), appeared, 1)).toEqual([])
    expect(
      newlyNeeding(
        appeared,
        new Map([
          [1, 0],
          [2, 1]
        ]),
        1
      )
    ).toEqual([2])
  })
})

describe('attentionAnnouncement', () => {
  it('nennt einen Tab mit Titel, zwei mit beiden Titeln und mehr mit ihrer Zahl', () => {
    expect(attentionAnnouncement([], de)).toBeUndefined()
    expect(attentionAnnouncement(['Review'], de)).toBe('Review braucht dich')
    expect(attentionAnnouncement(['Review'], en)).toBe('Review needs you')
    expect(attentionAnnouncement(['Review', 'Ticket 92'], de)).toBe('Review und Ticket 92 brauchen dich')
    expect(attentionAnnouncement(['Review', 'Ticket 92'], en)).toBe('Review and Ticket 92 need you')
    expect(attentionAnnouncement(['A', 'B', 'C'], de)).toBe('3 Tabs brauchen dich')
    expect(attentionAnnouncement(['A', 'B', 'C'], en)).toBe('3 tabs need you')
  })
})
