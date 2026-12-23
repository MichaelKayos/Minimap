import { expect, it } from 'vitest'
import { copyMarkingDraft, moveMarkingRow, readMarkingDraft } from '@src/shared/studio/marking-draft'
import { markingTable } from '@src/shared/studio/marking-definition'
it('erhält Reihenfolge, Kennungen und Rückfall beim Rundlauf und trennt die Vorschau', () => {
  const copy = readMarkingDraft(copyMarkingDraft(32))!
  expect(copy.table.rows).toEqual(markingTable.rows)
  expect(copy.table.fallback).toEqual(markingTable.fallback)
  expect(copy.table.parameters.gap).toBe(32)
  const changed = moveMarkingRow(copy, 'attached', -1)!
  const restored = readMarkingDraft(JSON.stringify(changed))
  expect(restored).toEqual(changed)
  expect(moveMarkingRow(changed, 'attached', 1)).toEqual(copy)
  expect(moveMarkingRow(changed, 'attached', -1)).toBeUndefined()
  expect(moveMarkingRow(copy, copy.table.fallback.id, 1)).toBeUndefined()
  expect(readMarkingDraft(JSON.stringify({ ...copy, active: true }))).toBeUndefined()
  expect(readMarkingDraft(JSON.stringify({ ...copy, operators: 2 }))).toBeUndefined()
  expect(readMarkingDraft(' '.repeat(64001))).toBeUndefined()
  expect(markingTable.parameters.gap).toBe(30)
})
