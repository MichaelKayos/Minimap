import { describe, expect, it } from 'vitest'
import { mergeChanges, type EntryState, type MergeInput } from '@src/shared/work-contexts/merge'
import type { EntryChange } from '@src/shared/work-contexts/entries'

const a = '11111111-1111-4111-8111-111111111111'
const b = '22222222-2222-4222-8222-222222222222'
const neu = '33333333-3333-4333-8333-333333333333'
const at = (text: string | null, revision: number): EntryState => ({ section: 'notes', text, revision })

function input(changes: EntryChange[], now: [string, EntryState][], title: Partial<MergeInput['title']> = {}) {
  return {
    atBase: new Map([
      [a, at('A', 1)],
      [b, at('B', 1)]
    ]),
    now: new Map(now),
    title: { atBase: 'T', now: 'T', keptSince: 1, ...title },
    changes
  }
}
const unchanged: [string, EntryState][] = [
  [a, at('A', 1)],
  [b, at('B', 1)]
]

describe('Zusammenführen je Eintrag (Ticket 50)', () => {
  it('übernimmt neue Einträge und Änderungen an seit der Basis unveränderten Einträgen', () => {
    const result = mergeChanges(
      input(
        [
          { kind: 'add', entry: { id: neu, section: 'decisions', text: 'N' } },
          { kind: 'edit', id: a, text: 'A2' },
          { kind: 'remove', id: b }
        ],
        unchanged,
        { next: 'T2' }
      )
    )
    expect(result).toEqual({
      writes: [
        { kind: 'add', id: neu, section: 'decisions', text: 'N' },
        { kind: 'set', id: a, text: 'A2' },
        { kind: 'set', id: b, text: null }
      ],
      conflicts: [],
      title: 'T2',
      changed: true
    })
  })
  it('lässt Änderungen anderer an anderen Einträgen stehen', () => {
    const result = mergeChanges(
      input(
        [{ kind: 'edit', id: a, text: 'A2' }],
        [
          [a, at('A', 1)],
          [b, at('B fremd', 2)]
        ]
      )
    )
    expect(result).toMatchObject({ writes: [{ kind: 'set', id: a, text: 'A2' }], conflicts: [] })
  })
  it('sichert widersprüchliche Bearbeitung als Konflikt und behält die vorhandene Fassung', () => {
    const result = mergeChanges(input([{ kind: 'edit', id: a, text: 'meins' }], [[a, at('fremd', 3)]]))
    expect(result).toEqual({
      writes: [],
      conflicts: [{ entryId: a, kept: 3, proposal: { kind: 'edit', text: 'meins' } }],
      title: 'T',
      changed: true
    })
  })
  it('sichert Bearbeiten gegen Löschen und Löschen gegen Bearbeiten in beiden Richtungen', () => {
    expect(mergeChanges(input([{ kind: 'edit', id: a, text: 'meins' }], [[a, at(null, 2)]]))).toMatchObject({
      writes: [],
      conflicts: [{ entryId: a, kept: 2, proposal: { kind: 'edit', text: 'meins' } }]
    })
    expect(mergeChanges(input([{ kind: 'remove', id: a }], [[a, at('fremd', 2)]]))).toMatchObject({
      writes: [],
      conflicts: [{ entryId: a, kept: 2, proposal: { kind: 'remove' } }]
    })
  })
  it('sieht gleiche Ergebnisse auf beiden Seiten nicht als Konflikt', () => {
    expect(mergeChanges(input([{ kind: 'edit', id: a, text: 'gleich' }], [[a, at('gleich', 2)]]))).toEqual({
      writes: [],
      conflicts: [],
      title: 'T',
      changed: false
    })
    expect(mergeChanges(input([{ kind: 'remove', id: a }], [[a, at(null, 2)]]))).toMatchObject({ changed: false })
    const again = { kind: 'add', entry: { id: neu, section: 'notes', text: 'N' } } as const
    expect(mergeChanges(input([again], [[neu, at('N', 2)]]))).toMatchObject({ changed: false })
  })
  it('sichert einen widersprüchlichen Titel als Konflikt', () => {
    expect(mergeChanges(input([], unchanged, { now: 'fremd', next: 'meins', keptSince: 4 }))).toEqual({
      writes: [],
      conflicts: [{ entryId: null, kept: 4, proposal: { kind: 'rename', title: 'meins' } }],
      title: 'fremd',
      changed: true
    })
    expect(mergeChanges(input([], unchanged, { now: 'gleich', next: 'gleich' }))).toMatchObject({ changed: false })
  })
  it('weist unbekannte, doppelt genannte und abweichend wiederholte Einträge ab', () => {
    const unknown = '44444444-4444-4444-8444-444444444444'
    expect(mergeChanges(input([{ kind: 'edit', id: unknown, text: 'x' }], unchanged))).toEqual({ reason: 'invalid' })
    expect(
      mergeChanges(
        input(
          [
            { kind: 'edit', id: a, text: 'x' },
            { kind: 'remove', id: a }
          ],
          unchanged
        )
      )
    ).toEqual({ reason: 'invalid' })
    const clash = { kind: 'add', entry: { id: a, section: 'notes', text: 'anders' } } as const
    expect(mergeChanges(input([clash], unchanged))).toEqual({ reason: 'invalid' })
    // Erst nach der Basis angelegt: Wer ihn ändern will, muss ihn gelesen haben.
    const later = new Map([[neu, at('N', 3)]])
    expect(mergeChanges({ ...input([{ kind: 'edit', id: neu, text: 'x' }], []), now: later })).toEqual({
      reason: 'invalid'
    })
  })
  it('stellt beim Entscheiden eines Konflikts einen gelöschten Eintrag mit der gewählten Fassung wieder her (55)', () => {
    const deleted: [string, EntryState][] = [[a, at(null, 2)]]
    const restore = { ...input([{ kind: 'edit', id: a, text: 'B', base: 2 }], deleted), atBase: new Map(deleted) }
    // Ohne Entscheidung bleibt ein gelöschter Eintrag unberührbar.
    expect(mergeChanges(restore)).toEqual({ reason: 'invalid' })
    expect(mergeChanges({ ...restore, resolving: new Set([a]) })).toMatchObject({
      writes: [{ kind: 'set', id: a, text: 'B' }],
      conflicts: [],
      changed: true
    })
  })
})
