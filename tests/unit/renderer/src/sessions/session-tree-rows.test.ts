import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import type { TreeNode } from '@src/renderer/src/sessions/session-tree'
import { movedKey, movedSessionId, rowStarts, withMovedKey } from '@src/renderer/src/sessions/session-tree-rows'

const ended = (count: number): string => `${count} beendet`

describe('rowStarts', () => {
  it('nimmt den Titel einer Session, Shell oder Gruppe', () => {
    const shell: TreeNode = {
      kind: 'shell',
      key: 'sh:1',
      shell: { id: '1', title: 'Shell', ended: false },
      title: 'Shell',
      hit: false,
      children: []
    }
    const group: TreeNode = {
      kind: 'loose',
      key: 'loose',
      title: 'Ohne Ticket',
      activity: undefined,
      hit: false,
      children: []
    }
    expect(rowStarts(shell, ended)).toEqual(['Shell'])
    expect(rowStarts(group, ended)).toEqual(['Ohne Ticket'])
  })

  it('nimmt bei Tickets Feature, Nummer und Titel, ohne leere Teile', () => {
    const ticket = (featureTitle?: string): TreeNode => ({
      kind: 'ticket',
      key: 't:1',
      ticket: { path: entryPath('.scratch/a/issues/01-x.md'), number: '01', title: 'Erstes' },
      featureTitle,
      activity: undefined,
      hit: false,
      children: []
    })
    expect(rowStarts(ticket('Feature'), ended)).toEqual(['Feature', '01', 'Erstes'])
    expect(rowStarts(ticket(), ended)).toEqual(['01', 'Erstes'])
  })

  it('nennt bei „n beendet“ die Zahl', () => {
    expect(rowStarts({ kind: 'fold', key: 'fold:x', children: [] }, ended)).toEqual(['0 beendet'])
  })
})

describe('Umbenennen einer Session', () => {
  const renamed = new Map([
    ['s:alt', 's:neu'],
    ['fold:s:alt', 'fold:s:neu']
  ])

  it('zieht Schlüssel und ID um und lässt andere stehen', () => {
    expect(movedKey('s:alt', renamed)).toBe('s:neu')
    expect(movedKey('s:andere', renamed)).toBe('s:andere')
    expect(movedKey(undefined, renamed)).toBeUndefined()
    expect(movedSessionId('alt', renamed)).toBe('neu')
    expect(movedSessionId('andere', renamed)).toBe('andere')
    expect(movedSessionId(undefined, renamed)).toBeUndefined()
  })

  it('zieht Menü und Tooltip an ihrem Schlüssel mit', () => {
    expect(withMovedKey({ key: 'fold:s:alt', top: 3 }, renamed)).toEqual({ key: 'fold:s:neu', top: 3 })
    expect(withMovedKey({ key: 'x', top: 3 }, renamed)).toEqual({ key: 'x', top: 3 })
    expect(withMovedKey(undefined, renamed)).toBeUndefined()
  })
})
