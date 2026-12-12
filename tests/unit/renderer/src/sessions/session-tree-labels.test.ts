import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import { messagesFor } from '@src/shared/i18n'
import type { Session } from '@src/shared/session'
import type { TreeNode, TreeRow } from '@src/renderer/src/sessions/session-tree'
import { busyWordOf, rowLabel, type TreeLabelFacts } from '@src/renderer/src/sessions/session-tree-labels'
import { session } from '../../../builders'

const words = messagesFor('de')

const facts = (overrides: Partial<TreeLabelFacts> = {}): TreeLabelFacts => ({
  words,
  inField: () => false,
  shellInField: () => false,
  shellWord: () => 'läuft',
  sessionBusy: () => undefined,
  foldArchiving: () => false,
  ...overrides
})

const sessionNode = (id: string, children: TreeNode<Session>[] = []): Extract<TreeNode<Session>, { kind: 'session' }> =>
  ({
    kind: 'session',
    key: `s:${id}`,
    session: session({ id, status: 'free' }),
    title: `Titel ${id}`,
    hit: false,
    children
  }) as Extract<TreeNode<Session>, { kind: 'session' }>

const row = (node: TreeNode<Session>, expanded?: boolean): TreeRow<Session> =>
  ({ node, depth: 0, expanded }) as TreeRow<Session>

describe('rowLabel', () => {
  it('nennt bei einer Session Titel, Feld und was gerade läuft', () => {
    const node = sessionNode('a')
    const label = rowLabel(row(node), facts({ inField: () => true, sessionBusy: () => words.sidebar.archiving }))
    expect(label.startsWith('Titel a, ')).toBe(true)
    expect(label).toContain(words.sidebar.inField)
    expect(label.endsWith(words.sidebar.archiving)).toBe(true)
  })

  it('sagt bei einer eingeklappten Session, was darunter geschieht', () => {
    const node = sessionNode('a', [sessionNode('b')])
    expect(rowLabel(row(node, false), facts())).toContain(`${words.sidebar.beneath} 1`)
    expect(rowLabel(row(node, true), facts())).not.toContain(words.sidebar.beneath)
  })

  it('nennt bei einer Shell Art, Zustand und Feld', () => {
    const shell: TreeNode<Session> = {
      kind: 'shell',
      key: 'sh:1',
      shell: { id: '1', title: 'Shell', ended: false },
      title: 'Shell',
      hit: false,
      children: []
    }
    expect(rowLabel(row(shell), facts({ shellInField: () => true }))).toBe(
      ['Shell', words.sidebar.shells.kind, 'läuft', words.sidebar.inField].join(', ')
    )
  })

  it('nennt bei „n beendet“ die Zahl und ob gerade archiviert wird', () => {
    const fold: TreeNode<Session> = { kind: 'fold', key: 'fold:loose', children: [sessionNode('a'), sessionNode('b')] }
    expect(rowLabel(row(fold, false), facts())).toBe(words.sidebar.endedLabel(2))
    const archiving = facts({ foldArchiving: (key) => key === 'fold:loose' })
    expect(rowLabel(row(fold, false), archiving)).toBe(`${words.sidebar.endedLabel(2)}, ${words.sidebar.archiving}`)
    expect(busyWordOf(fold, archiving)).toBe(words.sidebar.archiving)
  })

  it('nennt bei Tickets Feature, Nummer und Titel, bei anderen Überschriften den Titel', () => {
    const ticket: TreeNode<Session> = {
      kind: 'ticket',
      key: 't:1',
      ticket: { path: entryPath('.scratch/a/issues/01-x.md'), number: '01', title: 'Erstes' },
      featureTitle: 'Alpha',
      activity: undefined,
      hit: false,
      children: []
    }
    expect(rowLabel(row(ticket), facts())).toBe(`Alpha, ${words.sidebar.ticket('01', 'Erstes')}`)
    const loose: TreeNode<Session> = {
      kind: 'loose',
      key: 'loose',
      title: 'Ohne Ticket',
      activity: undefined,
      hit: false,
      children: []
    }
    expect(rowLabel(row(loose), facts())).toBe('Ohne Ticket')
  })
})

describe('busyWordOf', () => {
  it('fragt bei einer Session nach ihr, bei anderen Zeilen nichts', () => {
    const node = sessionNode('a')
    expect(busyWordOf(node, facts({ sessionBusy: (id) => (id === node.session.id ? 'x' : undefined) }))).toBe('x')
    const loose: TreeNode<Session> = {
      kind: 'loose',
      key: 'loose',
      title: 'Ohne Ticket',
      activity: undefined,
      hit: false,
      children: []
    }
    expect(busyWordOf(loose, facts())).toBeUndefined()
  })
})
