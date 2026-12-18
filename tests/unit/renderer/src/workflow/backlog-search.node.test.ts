import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { epicCardOf, type BacklogInput } from '@src/shared/workflow/backlog'
import { backlogSearch, firstHit } from '@src/renderer/src/workflow/backlog-search'
import { feature } from '../../../builders'

const words = messagesFor('de').workflow.features
const features = [
  feature({ id: 'login', title: 'Login', epic: 'konto' }),
  feature({ id: 'logout', title: 'Logout', epic: 'konto' }),
  feature({ id: 'board', title: 'Board' })
]
const input: BacklogInput = {
  features,
  epics: [{ id: 'konto', title: 'Konto', description: '' }],
  showSunset: false,
  figuresOf: () => undefined,
  attentionOf: () => ({ needsYou: 0, running: 0 })
}

function search(query: string, options: { epicMode?: boolean; open?: boolean } = {}) {
  const openCard = options.open ? epicCardOf(input, 'konto') : undefined
  return backlogSearch({ query, input, openCard, epicMode: options.epicMode ?? false, visible: features }, words)
}

describe('Suche im Feature Backlog (infrastructure/27)', () => {
  it('ohne Epics: flache Treffer, Überschrift mit Zahl, Enter öffnet das erste Feature', () => {
    expect(search('')).toMatchObject({ searching: false, heading: '3 Features', label: undefined })
    const found = search('board ')
    expect(found).toMatchObject({ query: 'board', searching: true, heading: '1 von 3 Features' })
    expect(firstHit(found)).toEqual({ kind: 'feature', id: 'board' })
    expect(firstHit(search('nichts'))).toBeUndefined()
  })

  it('mit Epics: Enter öffnet zuerst ein passendes Epic, sonst das erste Feature', () => {
    expect(search('', { epicMode: true }).label).toBe('Features und Epics suchen')
    expect(firstHit(search('konto', { epicMode: true }))).toEqual({ kind: 'epic', id: 'konto' })
    const logout = search('logout', { epicMode: true })
    expect(logout.heading).toBe('1 Treffer: 0 Epics, 1 Feature')
    expect(firstHit(logout)).toEqual({ kind: 'feature', id: 'logout' })
  })

  it('auf der Seite eines Epics nur seine Features', () => {
    expect(search('', { epicMode: true, open: true })).toMatchObject({
      heading: '2 Features',
      label: 'Features in diesem Epic suchen'
    })
    const none = search('board', { epicMode: true, open: true })
    expect(none.inEpic).toEqual([])
    expect(none.heading).toBe('0 Treffer in diesem Epic')
    expect(firstHit(none)).toBeUndefined()
    expect(firstHit(search('logout', { open: true }))).toEqual({ kind: 'feature', id: 'logout' })
  })
})
