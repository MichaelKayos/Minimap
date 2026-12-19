import { describe, expect, it } from 'vitest'
import { isEmpty, rebase, withChange, withTitle, type LocalDraft } from '@src/renderer/src/work-contexts/draft'

const a = '11111111-1111-4111-8111-111111111111'
const n = '33333333-3333-4333-8333-333333333333'
const empty: LocalDraft = { id: 'd', base: 1, operationId: 'o1', changes: [] }
const add = (text: string) => ({ kind: 'add', entry: { id: n, section: 'notes', text } }) as const
const clean = { revision: 4, conflicts: new Set<string | null>() }

describe('Nutzerentwurf zu einem Arbeitsstand (Ticket 50)', () => {
  it('fasst Änderungen je Eintrag zusammen und behält die Revision, die der Nutzer zuerst sah', () => {
    let draft = withChange(empty, add('x'), 1)
    draft = withChange(draft, { kind: 'edit', id: n, text: 'y' }, 2)
    expect(draft.changes).toEqual([add('y')])
    expect(withChange(draft, { kind: 'remove', id: n }, 2).changes).toEqual([])
    draft = withChange(draft, { kind: 'edit', id: a, text: '1' }, 2)
    draft = withChange(draft, { kind: 'edit', id: a, text: '2' }, 3)
    expect(draft.changes).toEqual([add('y'), { kind: 'edit', id: a, text: '2', base: 2 }])
    draft = withChange(draft, { kind: 'remove', id: a }, 5)
    expect(draft.changes.at(-1)).toEqual({ kind: 'remove', id: a, base: 2 })
    expect(withTitle(withTitle(empty, 'T', 2), 'U', 3)).toMatchObject({ title: 'U', titleBase: 2 })
    expect(isEmpty(empty)).toBe(true)
    expect(isEmpty({ ...empty, title: 'T' })).toBe(false)
  })
  it('hebt nach bestätigter Änderung nur das auf die neue Revision, was seither dazukam', () => {
    const edit = { kind: 'edit', id: a, text: '1', base: 1 } as const
    const sent: LocalDraft = { ...empty, title: 'T', titleBase: 1, changes: [add('x'), edit] }
    expect(rebase(sent, sent, clean, 'o2')).toEqual({ id: 'd', base: 4, operationId: 'o2', changes: [] })
    const later: LocalDraft = { ...sent, title: 'T2', changes: [add('x2'), { ...edit, text: '2' }] }
    expect(rebase(later, sent, clean, 'o2')).toEqual({
      id: 'd',
      base: 4,
      operationId: 'o2',
      title: 'T2',
      titleBase: 4,
      changes: [
        { kind: 'edit', id: n, text: 'x2', base: 4 },
        { kind: 'edit', id: a, text: '2', base: 4 }
      ]
    })
    // Gesendet angelegt, danach im Entwurf wieder entfernt.
    expect(rebase({ ...sent, changes: [edit] }, sent, clean, 'o2').changes).toEqual([
      { kind: 'remove', id: n, base: 4 }
    ])
  })
  it('lässt einen im Konflikt geendeten Eintrag auf seiner alten Basis, damit nichts still überschrieben wird', () => {
    const edit = { kind: 'edit', id: a, text: '1', base: 1 } as const
    const sent: LocalDraft = { ...empty, title: 'T', titleBase: 1, changes: [edit] }
    const later: LocalDraft = { ...sent, title: 'T2', changes: [{ ...edit, text: '2' }] }
    expect(rebase(later, sent, { revision: 4, conflicts: new Set([a, null]) }, 'o2')).toMatchObject({
      titleBase: 1,
      changes: [{ ...edit, text: '2' }]
    })
  })
})
