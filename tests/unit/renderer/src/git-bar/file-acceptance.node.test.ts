import { describe, expect, it } from 'vitest'
import { ticket } from '@tests/unit/builders'
import { criterionIndex, fileKey, matches, nextOpen, type FileStatus } from '@src/renderer/src/git-bar/file-acceptance'
import type { ReviewFile } from '@src/renderer/src/git-bar/review-files'

const file = (path: string, from: string | null = null, source: ReviewFile['source'] = 'committed') =>
  ({ path, from, source, change: 'modified', added: 1, deleted: 1 }) as ReviewFile

describe('fileKey', () => {
  it('trennt dieselbe Datei als Commit und als offene Änderung', () => {
    expect(fileKey(file('a'))).not.toBe(fileKey(file('a', null, 'open')))
  })
})

describe('criterionIndex: Zuordnung zur Anforderung', () => {
  const value = ticket({
    criteria: [
      { checked: false, label: 'Prüft `src/a.ts`' },
      { checked: false, label: 'Weiter', evidence: [{ text: 'siehe src/b.ts' }] as never }
    ]
  })
  it('ordnet nur vollständige Pfade aus Kriterium oder Beleg zu', () => {
    expect(criterionIndex(value, file('src/a.ts'))).toBe(0)
    expect(criterionIndex(value, file('src/b.ts'))).toBe(1)
    expect(criterionIndex(value, file('a.ts'))).toBe(-1)
  })
  it('erkennt eine umbenannte Datei am alten Pfad', () => {
    expect(criterionIndex(value, file('src/neu.ts', 'src/a.ts'))).toBe(0)
  })
})

describe('matches und nextOpen', () => {
  const files = [file('b'), file('a'), file('c', 'alt')]
  const states: Record<string, FileStatus> = { b: 'accepted', a: 'changed', c: 'open' }
  const status = (item: ReviewFile) => states[item.path]!
  const group = (item: ReviewFile) => ({ a: 1, b: 2, c: 0 })[item.path]!
  const options = { query: '', filter: 'all', group: 'file' } as const

  it('filtert nach Stand und Suchtext, auch über den alten Pfad', () => {
    expect(matches(files, { ...options, filter: 'open' }, status, group).map((f) => f.path)).toEqual(['a', 'c'])
    expect(matches(files, { ...options, filter: 'changed' }, status, group).map((f) => f.path)).toEqual(['a'])
    expect(matches(files, { ...options, query: ' ALT ' }, status, group).map((f) => f.path)).toEqual(['c'])
  })
  it('sortiert nach Anforderung', () => {
    expect(matches(files, { ...options, group: 'criterion' }, status, group).map((f) => f.path)).toEqual([
      'c',
      'a',
      'b'
    ])
  })
  it('findet die nächste offene Datei im Kreis und überspringt akzeptierte', () => {
    expect(nextOpen(files, files[2]!, status, files)?.path).toBe('a')
    expect(nextOpen(files, files[1]!, status, [files[1]!])).toBeUndefined()
  })
})
