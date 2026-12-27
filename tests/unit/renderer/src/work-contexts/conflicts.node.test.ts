import { describe, expect, it } from 'vitest'
import {
  changedSince,
  combinedDraft,
  compare,
  decisionChange,
  type Conflict
} from '@src/renderer/src/work-contexts/conflicts'
import type { HistoryItem } from '@src/shared/work-contexts/entries'

const ziel = '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
const notiz = '6e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
const context = {
  title: 'Stand',
  entries: [
    { id: notiz, section: 'notes', text: 'Notiz' },
    { id: ziel, section: 'notes', text: 'Ziel A' }
  ]
}
const conflict: Conflict = {
  id: 'c0000000-0000-4000-8000-000000000001',
  entryId: ziel,
  base: 1,
  revision: 3,
  kept: 2,
  current: 2,
  proposal: { kind: 'edit', text: 'Ziel B' },
  origin: 'agent',
  author: 'Claude',
  sourceSession: 'session-b',
  created: 30
}
const history: HistoryItem[] = [
  { revision: 1, generation: 1, origin: 'user', created: 10 },
  { revision: 2, generation: 2, origin: 'user', sourceSession: 'fenster', created: 20 }
]
const base = {
  id: 'x',
  revision: 1,
  generation: 1,
  origin: 'user' as const,
  created: 10,
  title: 'Alt',
  entries: [{ id: ziel, section: 'notes', text: 'Ziel' }]
}

describe('Konkurrierende Fassungen vergleichen (Ticket 55)', () => {
  it('zeigt Basis und beide Fassungen mit Herkunft, die eigene zuerst', () => {
    const view = compare(context, conflict, { history, base })
    expect(view).toMatchObject({ entryId: ziel, base: 'Ziel' })
    expect(view.versions).toEqual([
      {
        side: 'kept',
        text: 'Ziel A',
        own: true,
        provenance: { origin: 'user', sourceSession: 'fenster', created: 20 }
      },
      {
        side: 'other',
        text: 'Ziel B',
        own: false,
        provenance: { origin: 'agent', author: 'Claude', sourceSession: 'session-b', created: 30 }
      }
    ])
    // Kam die abweichende Fassung vom Nutzer, steht sie zuerst.
    const mine = compare(context, { ...conflict, origin: 'user', author: undefined }, { history: [], base })
    expect(mine.versions.map(({ side }) => side)).toEqual(['other', 'kept'])
  })

  it('kennt gelöschte Fassungen, den Titel und eine noch nicht geladene Basis', () => {
    const removed = compare(
      { ...context, entries: [] },
      { ...conflict, proposal: { kind: 'remove' } },
      { history, base: undefined }
    )
    expect(removed).toMatchObject({ base: undefined })
    expect(removed.versions.map(({ text }) => text)).toEqual([null, null])
    const title = compare(
      context,
      { ...conflict, entryId: null, proposal: { kind: 'rename', title: 'Neu' } },
      { history, base }
    )
    expect(title).toMatchObject({ base: 'Alt', versions: [{ text: 'Stand' }, { text: 'Neu' }] })
  })

  it('erkennt eine dritte Änderung an der behaltenen Fassung seit dem Vergleich', () => {
    expect(changedSince(conflict, { revision: 3, current: 2 })).toBe(false)
    expect(changedSince({ ...conflict, current: 4 }, { revision: 3, current: 2 })).toBe(true)
    expect(changedSince(conflict, undefined)).toBe(false)
  })

  it('kombiniert beide Texte zu einem Entwurf, beim Titel in einer Zeile', () => {
    expect(combinedDraft(compare(context, conflict, { history, base }))).toBe('Ziel A\n\nZiel B')
    const title = compare(
      context,
      { ...conflict, entryId: null, proposal: { kind: 'rename', title: 'Neu' } },
      { history, base }
    )
    expect(combinedDraft(title)).toBe('Stand Neu')
  })

  it('schickt jede Wahl als gewöhnliche Änderung auf der verglichenen Revision', () => {
    const seen = { revision: 3, current: 2 }
    expect(decisionChange(conflict, 'keep', seen)).toEqual({ base: 3, changes: [], resolve: [conflict.id] })
    expect(decisionChange(conflict, 'other', seen)).toEqual({
      base: 3,
      changes: [{ kind: 'edit', id: ziel, text: 'Ziel B', base: 3 }],
      resolve: [conflict.id]
    })
    expect(decisionChange(conflict, 'combined', seen, 'beides').changes).toEqual([
      { kind: 'edit', id: ziel, text: 'beides', base: 3 }
    ])
    expect(decisionChange({ ...conflict, proposal: { kind: 'remove' } }, 'other', seen).changes).toEqual([
      { kind: 'remove', id: ziel, base: 3 }
    ])
    expect(
      decisionChange({ ...conflict, entryId: null, proposal: { kind: 'rename', title: 'Neu' } }, 'other', seen)
    ).toEqual({ base: 3, changes: [], title: 'Neu', titleBase: 3, resolve: [conflict.id] })
  })
})
