import { describe, expect, it } from 'vitest'
import { childEntry, entryPath, ROOT_ENTRY, type EntryPath } from '@src/shared/brands'

describe('childEntry (architecture/103)', () => {
  it('verlängert einen markierten Eintrag um Namen, immer mit /', () => {
    const feature = entryPath('.scratch/alpha')
    expect(childEntry(feature, 'spec.md')).toBe('.scratch/alpha/spec.md')
    expect(childEntry(feature, 'issues', '01-a.md')).toBe('.scratch/alpha/issues/01-a.md')
  })

  it('beginnt an der Umgebung selbst ohne / am Anfang', () => {
    expect(ROOT_ENTRY).toBe('')
    expect(childEntry(ROOT_ENTRY, '.minimap', 'setup.json')).toBe('.minimap/setup.json')
  })

  it('ohne Namen bleibt der Eintrag, wie er ist', () => {
    expect(childEntry(entryPath('a/b'))).toBe('a/b')
    expect(childEntry(ROOT_ENTRY)).toBe('')
  })

  it('nimmt Namen, die nur Punkte enthalten, aber mehr sind als . oder ..', () => {
    const names: string[] = ['..a', 'a..', '...', '.obsidian']
    for (const name of names) expect(childEntry(ROOT_ENTRY, name)).toBe(name)
  })

  // Ein Name ist eine Stufe: Mit Trenner oder als Verweis nach oben ergibt er kein Ergebnis, kein Wurf.
  it.each([
    ['/ im Namen', 'a/b'],
    ['\\ im Namen', 'a\\b'],
    ['/ am Anfang', '/etc'],
    ['Laufwerk unter Windows', 'C:\\Windows'],
    ['..', '..'],
    ['.', '.'],
    ['ein leerer Name', '']
  ])('weist %s ab', (_label, name: string) => {
    expect(childEntry(entryPath('a'), name)).toBeUndefined()
    expect(childEntry(entryPath('a'), 'b', name)).toBeUndefined()
    expect(childEntry(ROOT_ENTRY, name, 'c')).toBeUndefined()
  })

  it('weist einen Pfad ab, wie join ihn unter Windows oder POSIX zusammensetzt', () => {
    // `join('docs', 'agents')` ergibt unter Windows `docs\agents`, sonst `docs/agents`: zwei Namen, keiner.
    expect(childEntry(ROOT_ENTRY, 'docs\\agents')).toBeUndefined()
    expect(childEntry(ROOT_ENTRY, 'docs/agents')).toBeUndefined()
  })

  it('gibt für feste Namen immer einen Eintrag, für Namen aus einer Variable einen oder undefined', () => {
    // Der Übersetzer prüft feste Namen; der Typ sagt, ob der Aufrufer `undefined` behandeln muss.
    const fixed: EntryPath = childEntry(ROOT_ENTRY, 'docs', 'adr')
    const name: string = 'x.md'
    const loose: EntryPath | undefined = childEntry(fixed, name)
    expect([fixed, loose]).toEqual(['docs/adr', 'docs/adr/x.md'])
  })
})
