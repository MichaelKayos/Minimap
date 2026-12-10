import { describe, expect, it } from 'vitest'
import { pathCandidates } from '@src/renderer/src/terminal/path-candidates'

/** Was als Link gälte: der Text des Links (mit Zusatz) und der Pfad allein. */
const found = (text: string): { link: string; path: string }[] =>
  pathCandidates(text).map(({ start, end, path }) => ({ link: text.slice(start, end), path }))

describe('pathCandidates', () => {
  it('findet relative Pfade mit / und \\', () => {
    expect(found('geändert: src/foo.ts und src\\bar\\baz.vue')).toEqual([
      { link: 'src/foo.ts', path: 'src/foo.ts' },
      { link: 'src\\bar\\baz.vue', path: 'src\\bar\\baz.vue' }
    ])
    expect(found('siehe ./a/b.md und ../c.md')).toEqual([
      { link: './a/b.md', path: './a/b.md' },
      { link: '../c.md', path: '../c.md' }
    ])
  })

  it('findet absolute Pfade unter Windows und Unix', () => {
    expect(found('C:\\Projekte\\app\\src\\foo.ts')).toEqual([
      { link: 'C:\\Projekte\\app\\src\\foo.ts', path: 'C:\\Projekte\\app\\src\\foo.ts' }
    ])
    expect(found('in c:/projekte/app/foo.ts drin')).toEqual([
      { link: 'c:/projekte/app/foo.ts', path: 'c:/projekte/app/foo.ts' }
    ])
    expect(found('/home/a/app/foo.ts')).toEqual([{ link: '/home/a/app/foo.ts', path: '/home/a/app/foo.ts' }])
  })

  it('nimmt :zeile, :zeile:spalte und :a-b in den Link und liest sie', () => {
    expect(pathCandidates('src/foo.ts:42')).toEqual([{ start: 0, end: 13, path: 'src/foo.ts', position: { line: 42 } }])
    expect(pathCandidates('src/foo.ts:42:7')).toEqual([
      { start: 0, end: 15, path: 'src/foo.ts', position: { line: 42, column: 7 } }
    ])
    expect(pathCandidates('src/foo.ts:10-20')).toEqual([
      { start: 0, end: 16, path: 'src/foo.ts', position: { line: 10, endLine: 20 } }
    ])
    expect(found('C:\\app\\foo.ts:3:1')).toEqual([{ link: 'C:\\app\\foo.ts:3:1', path: 'C:\\app\\foo.ts' }])
  })

  it('findet den Pfad in Update(…) von Claude Code, ohne die Klammern', () => {
    expect(found('● Update(src/renderer/App.vue)')).toEqual([
      { link: 'src/renderer/App.vue', path: 'src/renderer/App.vue' }
    ])
    expect(found('[src/a.ts] {src/b.ts} <src/c.ts>')).toEqual([
      { link: 'src/a.ts', path: 'src/a.ts' },
      { link: 'src/b.ts', path: 'src/b.ts' },
      { link: 'src/c.ts', path: 'src/c.ts' }
    ])
  })

  it('lässt Anführungszeichen und Backticks weg', () => {
    expect(found('"src/a.ts" \'src/b.ts\' `src/c.ts:4` „src/d.ts“')).toEqual([
      { link: 'src/a.ts', path: 'src/a.ts' },
      { link: 'src/b.ts', path: 'src/b.ts' },
      { link: 'src/c.ts:4', path: 'src/c.ts' },
      { link: 'src/d.ts', path: 'src/d.ts' }
    ])
  })

  it('lässt ein . oder , am Ende weg', () => {
    expect(found('Ich habe src/foo.ts geändert, dann src/bar.ts.')).toEqual([
      { link: 'src/foo.ts', path: 'src/foo.ts' },
      { link: 'src/bar.ts', path: 'src/bar.ts' }
    ])
    expect(found('src/foo.ts:42, src/bar.ts:7.')).toEqual([
      { link: 'src/foo.ts:42', path: 'src/foo.ts' },
      { link: 'src/bar.ts:7', path: 'src/bar.ts' }
    ])
  })

  it('findet einen Dateinamen ohne Ordner, wenn er eine Endung hat', () => {
    expect(found('siehe README.md und .gitignore')).toEqual([
      { link: 'README.md', path: 'README.md' },
      { link: '.gitignore', path: '.gitignore' }
    ])
  })

  it('nimmt e.g., v1.2, Zahlen und Abkürzungen nicht als Kandidaten', () => {
    expect(found('e.g. i.e. z.B. v1.2 0.5s 3.14 etc. ... Hallo.')).toEqual([])
  })

  it('überlässt Web-Adressen dem Addon für Web-Links', () => {
    expect(found('https://example.com/src/foo.ts file:///C:/app/foo.ts')).toEqual([])
  })

  it('nimmt nur Trenner ohne Namen nicht als Kandidaten', () => {
    expect(found('/ // .. ./ \\')).toEqual([])
  })
})
