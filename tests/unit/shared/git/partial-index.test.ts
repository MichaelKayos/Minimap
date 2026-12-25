import { it, expect, describe } from 'vitest'
import { selectableHunks, selectedPatch, lineIds } from '@src/shared/git/partial-index'
const header = 'diff --git a/foo b/foo\nindex aaa..bbb 100644\n--- a/foo\n+++ b/foo\n'
const source = header + '@@ -1,2 +1,2 @@\n alt\n-eins\n+zwei\n@@ -30 +30 @@\n-fern\n+weit\n'
const selection = { source, path: 'foo', hunk: 0, staged: false, lines: [2] }
describe('Teilauswahl für den Index', () => {
  it('kennt nur geänderte Zeilen und lässt den anderen Abschnitt aus', () => {
    const hunks = selectableHunks(source, 'foo')
    expect(hunks).toHaveLength(2)
    expect(lineIds(hunks[0]!)).toEqual([1, 2])
    expect(selectedPatch(selection)).toContain(' alt\n eins\n+zwei\n')
    expect(selectedPatch(selection)).not.toContain('fern')
    expect(selectedPatch({ ...selection, staged: true, lines: [1] })).toContain(' alt\n-eins\n zwei\n')
  })
  it('weist fremde Zeilen, Kontext und unvollständige Dateien ab', () => {
    for (const lines of [[], [0], [7]]) expect(selectedPatch({ ...selection, lines })).toBeUndefined()
    expect(selectedPatch({ ...selection, hunk: 4 })).toBeUndefined()
    for (const value of [
      source.slice(0, -1),
      source + '\\ No newline at end of file\n',
      source + source,
      source.replace('100644', '120000'),
      source + '\0\n'
    ]) {
      expect(selectableHunks(value, 'foo')).toEqual([])
    }
    expect(selectableHunks(source, '../foo')).toEqual([])
    expect(selectableHunks(source, 'other')).toEqual([])
  })
})
