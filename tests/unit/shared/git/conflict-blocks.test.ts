import { it, expect } from 'vitest'
import { conflictBlocks, resolveBlocks } from '@src/shared/git/conflict-blocks'
it('behält Leerzeilen und löst mehrere Blöcke mit eigener Markerbreite einzeln auf', () => {
  const text = 'a\n<<<<<<<< ours\nL\n\n|||||||| old\nB\n========\nR\n>>>>>>>> theirs\n<<<<<<<\nX\n=======\nY\n>>>>>>>\n'
  const blocks = conflictBlocks(text)!
  expect(blocks).toHaveLength(2)
  expect(resolveBlocks(text, blocks, new Map())).toBe(text)
  expect(
    resolveBlocks(
      text,
      blocks,
      new Map([
        [1, 'base'],
        [9, 'theirs']
      ])
    )
  ).toBe('a\nB\nY\n')
  expect(
    resolveBlocks(
      text,
      blocks,
      new Map([
        [1, 'both'],
        [9, 'ours']
      ])
    )
  ).toBe('a\nL\n\nR\nX\n')
})
it.each([
  '=======',
  '<<<<<<<',
  '<<<<<<<\n<<<<<<<',
  '<<<<<<<\n========',
  '<<<<<<<\n>>>>>>>',
  '<<<<<<<\n=======\n=======',
  '<<<<<<<\n=======\n|||||||'
])('weist unvollständige oder verschachtelte Marker zurück (%s)', (text) => {
  expect(conflictBlocks(text)).toBeUndefined()
})
