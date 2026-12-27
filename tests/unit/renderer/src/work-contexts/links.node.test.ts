import { expect, it } from 'vitest'
import type { LinkView } from '@src/shared/work-contexts/links'
import { adoptable, emphasized, linkLabel, refFromInput } from '@src/renderer/src/work-contexts/links'

const link = (status: LinkView['status'], here: boolean): LinkView =>
  ({ id: 'l', kind: 'file', ref: 'a.md', status, here }) as LinkView

it('bietet Übernehmen für geänderte Dateien und aktuelle aus einer anderen Arbeitskopie', () => {
  expect(adoptable(link('changed', true))).toBe(true)
  expect(adoptable(link('current', false))).toBe(true)
  expect(adoptable(link('current', true))).toBe(false)
  expect(adoptable(link('missing', false))).toBe(false)
})

it('hebt geänderte und fehlende Verknüpfungen hervor', () => {
  expect(emphasized(link('changed', true))).toBe(true)
  expect(emphasized(link('missing', true))).toBe(true)
  expect(emphasized(link('current', true))).toBe(false)
  expect(emphasized(link('unknown', false))).toBe(false)
})

it('zeigt Tickets mit Nummer und Titel, Features mit Titel, sonst den Verweis', () => {
  const board = {
    tickets: [{ path: '.scratch/a/issues/84-x.md', number: '84', title: 'Git-Leiste' }],
    features: [{ path: '.scratch/a', title: 'App-Rahmen' }]
  }
  expect(linkLabel({ kind: 'ticket', ref: '.scratch/a/issues/84-x.md' }, board)).toBe('84 · Git-Leiste')
  expect(linkLabel({ kind: 'feature', ref: '.scratch/a' }, board)).toBe('App-Rahmen')
  expect(linkLabel({ kind: 'branch', ref: 'feature/git' }, board)).toBe('feature/git')
  expect(linkLabel({ kind: 'ticket', ref: 'unbekannt.md' }, board)).toBe('unbekannt.md')
})

it('liest das Feld beim Anlegen als Ticket, Feature oder Branch, sonst als keine Verknüpfung', () => {
  const board = {
    tickets: [{ path: '.scratch/a/issues/84-x.md', number: '84', title: 'Git-Leiste' }],
    features: [{ path: '.scratch/a', title: 'App-Rahmen' }]
  }
  expect(refFromInput('84 · Git-Leiste', board)).toEqual({ kind: 'ticket', ref: '.scratch/a/issues/84-x.md' })
  expect(refFromInput('.scratch/a/issues/84-x.md', board)).toEqual({ kind: 'ticket', ref: '.scratch/a/issues/84-x.md' })
  expect(refFromInput('App-Rahmen', board)).toEqual({ kind: 'feature', ref: '.scratch/a' })
  expect(refFromInput(' feature/git-panel ', board)).toEqual({ kind: 'branch', ref: 'feature/git-panel' })
  expect(refFromInput('', board)).toBeUndefined()
  expect(refFromInput('kein branch', board)).toBeUndefined()
})
