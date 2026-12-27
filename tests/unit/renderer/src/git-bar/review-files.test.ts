import { expect, it } from 'vitest'
import { diffLinesOf } from '@src/shared/git/diff-lines'
import { contextGaps } from '@src/renderer/src/git-bar/review-files'
it('nummeriert ausgelassene Bereiche vor, zwischen und nach den Abschnitten auf beiden Seiten', () => {
  const view = diffLinesOf('@@ -1,0 +2 @@\n+neu\n@@ -4 +5 @@\n-a\n+b\n')
  expect(
    contextGaps(view, '1\nneu\n2\n3\nb\n4\n').map((gap) => gap.map((row) => [row.old, row.new, row.text]))
  ).toEqual([
    [[1, 1, '1']],
    [
      [2, 3, '2'],
      [3, 4, '3']
    ],
    [[5, 6, '4']]
  ])
})
