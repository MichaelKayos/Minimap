import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/diff-lines.json'
import workingTable from '@fixtures/git/working-changes.json'
import { addedFilePatch, cappedPatch, countedLines, diffLinesOf, MAX_PATCH_BYTES } from '@src/shared/git/diff-lines'
import type { GitAnswer } from '@src/shared/git/git-availability'
import { workingStateOf } from '@src/shared/git/working-changes'

describe('Zeilen eines Diffs (fixtures/git/diff-lines.json)', () => {
  it.each(table.patches)('$name', ({ patch, expected }) => {
    expect(diffLinesOf(patch)).toEqual(expected)
  })
})

describe('Eine nicht verfolgte Datei als Diff', () => {
  it.each(table.added)('$name', ({ text, expected }) => {
    expect(addedFilePatch(text)).toBe(expected)
  })
})

describe('Änderungen im Arbeitsordner (fixtures/git/working-changes.json)', () => {
  it.each(workingTable.states)('$name', ({ status, staged, unstaged, expected }) => {
    expect(workingStateOf(status, staged as GitAnswer, unstaged as GitAnswer) ?? null).toEqual(expected)
  })
})

describe('cappedPatch: ein großer Diff zeigt nur seinen Anfang', () => {
  it('lässt einen kleinen Diff ganz, auch genau an der Grenze', () => {
    expect(cappedPatch('a\nb\n', 2)).toEqual({ patch: 'a\nb\n', truncated: false })
    expect(cappedPatch('a\nb', 2)).toEqual({ patch: 'a\nb', truncated: false })
    expect(cappedPatch('', 2)).toEqual({ patch: '', truncated: false })
  })

  it('kürzt nach Zeilen nur, wenn eine Grenze gesagt ist', () => {
    expect(cappedPatch('a\nb\nc\n', 2)).toEqual({ patch: 'a\nb\n', truncated: true })
    expect(cappedPatch('a\n'.repeat(20_000)).truncated).toBe(false)
  })

  it('kürzt nach Größe am Ende einer ganzen Zeile, auch bei nur einer Zeile', () => {
    const line = `${'x'.repeat(99)}\n`
    const cut = cappedPatch(line.repeat(MAX_PATCH_BYTES / 100 + 1), 50_000)
    expect(cut).toEqual({ patch: line.repeat(MAX_PATCH_BYTES / 100), truncated: true })
    expect(cappedPatch('x'.repeat(MAX_PATCH_BYTES + 5), 5).patch).toHaveLength(MAX_PATCH_BYTES)
  })
})

it('countedLines zählt, was dazukam und wegging', () => {
  expect(countedLines(diffLinesOf('@@ -1,2 +1,3 @@\n a\n-b\n+c\n+d\n'))).toEqual({ added: 2, removed: 1 })
})
