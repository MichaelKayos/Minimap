import { describe, expect, it } from 'vitest'
import { editorView, localDraftOf, otherDrafts, sectionEditing, tabOf } from '@src/renderer/src/work-contexts/editor'

const ids = {
  a: '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b',
  b: '6e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b',
  c: '7e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b',
  d: '8e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
}
const context = {
  title: 'Stand',
  entries: [
    { id: ids.a, section: 'notes', text: 'eins' },
    { id: ids.b, section: 'decisions', text: 'zwei' },
    { id: ids.c, section: 'notes', text: 'drei' }
  ]
}
const draft = (more: object = {}) => ({ id: ids.d, base: 1, operationId: ids.d, changes: [], ...more })

describe('Editor eines Arbeitsstands (M15, Ticket 53)', () => {
  it('ohne Entwurf der bestätigte Inhalt, nach Abschnitten in der Folge ihres ersten Eintrags', () => {
    const view = editorView(context)
    expect(view.title).toBe('Stand')
    expect(view.titleChanged).toBe(false)
    expect(view.sections.map(({ key, entries }) => [key, entries.map(({ text }) => text)])).toEqual([
      ['notes', ['eins', 'drei']],
      ['decisions', ['zwei']]
    ])
    expect(view.sections.flatMap(({ entries }) => entries).every(({ changed }) => !changed)).toBe(true)
  })

  it('der Entwurf liegt darüber: geändert, entfernt, neu und neuer Titel, jeweils als geändert markiert', () => {
    const view = editorView(
      context,
      draft({
        title: 'Neu',
        changes: [
          { kind: 'edit', id: ids.a, text: 'EINS', base: 1 },
          { kind: 'remove', id: ids.b, base: 1 },
          { kind: 'add', entry: { id: ids.d, section: 'notes', text: 'vier' } }
        ]
      })
    )
    expect(view).toMatchObject({ title: 'Neu', titleChanged: true })
    expect(view.sections).toEqual([
      {
        key: 'notes',
        entries: [
          { id: ids.a, section: 'notes', text: 'EINS', changed: true },
          { id: ids.c, section: 'notes', text: 'drei', changed: false },
          { id: ids.d, section: 'notes', text: 'vier', changed: true }
        ]
      }
    ])
  })

  it('ein Titel im Entwurf, der dem bestätigten gleicht, gilt nicht als Änderung', () => {
    expect(editorView(context, draft({ title: 'Stand' })).titleChanged).toBe(false)
  })

  it('gesicherte Entwürfe: alle außer dem eigenen offenen, neueste zuerst; als offener Entwurf ohne Zeitstempel', () => {
    const stored = [
      { id: ids.a, base: 1, operationId: ids.a, changes: [], saved: 10 },
      { id: ids.b, base: 1, operationId: ids.b, changes: [], saved: 30, title: 'X', titleBase: 1 },
      { id: ids.c, base: 1, operationId: ids.c, changes: [], saved: 20 }
    ]
    expect(otherDrafts(stored, ids.a).map(({ id }) => id)).toEqual([ids.b, ids.c])
    expect(otherDrafts(stored, undefined)).toHaveLength(3)
    expect(localDraftOf(stored[1]!)).toEqual({
      id: ids.b,
      base: 1,
      operationId: ids.b,
      changes: [],
      title: 'X',
      titleBase: 1
    })
    expect(localDraftOf(stored[0]!)).not.toHaveProperty('title')
  })

  it('die Struktur gehört zum Reiter Inhalt, jede andere Ansicht ist ihr eigener Reiter', () => {
    expect(tabOf('structure')).toBe('content')
    expect(tabOf('versions')).toBe('versions')
  })

  it('ein Abschnitt zeigt Textfelder, wenn er geöffnet ist oder einen geänderten Eintrag hat', () => {
    const entry = { id: ids.a, section: 'notes', text: 'eins' }
    expect(sectionEditing({ key: 'notes', entries: [{ ...entry, changed: false }] }, [])).toBe(false)
    expect(sectionEditing({ key: 'notes', entries: [{ ...entry, changed: false }] }, ['notes'])).toBe(true)
    expect(sectionEditing({ key: 'notes', entries: [{ ...entry, changed: true }] }, [])).toBe(true)
  })
})
