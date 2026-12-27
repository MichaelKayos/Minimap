import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import type { TreeNode } from '@src/renderer/src/sessions/session-tree'
import {
  activeRowKey,
  describedByIds,
  failureStale,
  movedKey,
  movedSessionId,
  rowOpenAction,
  rowStarts,
  withMovedKey
} from '@src/renderer/src/sessions/session-tree-rows'
import { session } from '../../../builders'

const ended = (count: number): string => `${count} beendet`

describe('rowStarts', () => {
  it('nimmt den Titel einer Session, Shell oder Gruppe', () => {
    const shell: TreeNode = {
      kind: 'shell',
      key: 'sh:1',
      shell: { id: '1', title: 'Shell', ended: false },
      title: 'Shell',
      children: []
    }
    const group: TreeNode = {
      kind: 'loose',
      key: 'loose',
      title: 'Ohne Ticket',
      activity: undefined,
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

describe('Öffnen aus dem Baum (infrastructure/24)', () => {
  const lost = session({ id: 'weg', location: undefined })
  const here = session({ id: 'da', location: 'app' })
  const node = (one = here): TreeNode<typeof one> => ({
    kind: 'session',
    key: `s:${one.id}`,
    session: one,
    title: 'Session',
    children: []
  })
  const shell: TreeNode = {
    kind: 'shell',
    key: 'sh:1',
    shell: { id: '1', title: 'Shell', ended: false },
    title: 'Shell',
    children: []
  }

  it('Enter und Klick öffnen die Session oder das Terminal; der Pfeil einer Session und Überschriften klappen', () => {
    expect(rowOpenAction(node(), false)).toEqual({ kind: 'session', session: here })
    expect(rowOpenAction(node(), true)).toEqual({ kind: 'toggle' })
    expect(rowOpenAction(shell, true)).toEqual({ kind: 'shell', id: '1' })
    expect(rowOpenAction({ kind: 'fold', key: 'fold:x', children: [] }, false)).toEqual({ kind: 'toggle' })
  })

  it('der Grund gilt nicht mehr, wenn die Session weg ist oder sich öffnen lässt', () => {
    expect(failureStale(undefined, [lost])).toBe(false)
    expect(failureStale('weg', [lost])).toBe(false)
    expect(failureStale('weg', [here])).toBe(true)
    expect(failureStale('weg', undefined)).toBe(true)
    expect(failureStale('da', [here])).toBe(true)
  })

  it('beschreibt die Zeile mit Tooltip und Grund, ohne beides gar nicht', () => {
    expect(describedByIds(true, true)).toBe('session-tree-tip session-tree-error')
    expect(describedByIds(false, true)).toBe('session-tree-error')
    expect(describedByIds(true, false)).toBe('session-tree-tip')
    expect(describedByIds(false, false)).toBeUndefined()
  })
})

describe('activeRowKey: die Zeile mit dem wandernden Tabindex (infrastructure/27)', () => {
  const keys = ['f:a', 's:1', 's:2']

  it('die zuletzt fokussierte, sonst die aktuelle Session, sonst die erste', () => {
    expect(activeRowKey(keys, 's:2', 's:1')).toBe('s:2')
    expect(activeRowKey(keys, 's:weg', 's:1')).toBe('s:1')
    expect(activeRowKey(keys, undefined, 's:weg')).toBe('f:a')
    expect(activeRowKey([], undefined, undefined)).toBeUndefined()
  })
})
