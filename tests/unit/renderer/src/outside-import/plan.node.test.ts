import { expect, it } from 'vitest'
import type { ImportItem } from '@src/shared/outside-import'
import {
  decisions,
  applyChoice,
  changeSelection,
  visibleRows,
  createRows,
  totals
} from '@src/renderer/src/outside-import/plan'
it('erteilt keine pauschale Zustimmung bei lokalen Änderungen', () => {
  const rows = createRows(
    [
      { ...base, conflict: 'local' },
      { ...base, conflict: 'exists' }
    ],
    'ask'
  )
  applyChoice(rows, 'overwrite')
  expect(decisions(rows)).toBeUndefined()
  rows[0]!.approved = true
  expect(decisions(rows)).toEqual([
    { index: 0, choice: 'overwrite', confirmed: true },
    { index: 1, choice: 'overwrite', confirmed: false }
  ])
})
it('respektiert die letzte Abwahl, verlangt für lokal gelöschte Dateien die Freigabe und lässt beide Fassungen zu', () => {
  const rows = createRows(
    [
      { ...base, deselected: true },
      { ...base, conflict: 'local', targetStamp: '' }
    ],
    'overwrite'
  )
  expect(decisions(rows)).toBeUndefined()
  applyChoice(rows, 'both')
  expect(decisions(rows)).toEqual([{ index: 1, choice: 'both', confirmed: false }])
})
const base: ImportItem = {
  directory: false,
  source: 'a',
  target: 'a',
  status: 'pending',
  size: 2,
  sensitive: false,
  conflict: 'none',
  sourceStamp: '',
  targetStamp: '',
  git: 'new'
}
it('überspringt sensible Dateien auch bei Ordnerauswahl und zählt nur gewählte Dateien', () => {
  const rows = createRows(
    [
      { ...base, directory: true },
      { ...base, target: 'a/b' },
      { ...base, target: 'a/.env', sensitive: true }
    ],
    'ask'
  )
  changeSelection(rows, 0, false)
  expect(totals(rows).files).toBe(0)
  changeSelection(rows, 0, true)
  expect(totals(rows)).toMatchObject({ files: 1, bytes: 2 })
  expect(visibleRows(rows, new Set(['a']))).toHaveLength(1)
  changeSelection(rows, 2, true)
  expect(totals(rows).files).toBe(2)
})
