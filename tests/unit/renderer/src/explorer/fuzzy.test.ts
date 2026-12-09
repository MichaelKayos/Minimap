import { describe, expect, it } from 'vitest'
import {
  BestHits,
  candidateOf,
  fuzzyMatches,
  queryPieces,
  scoreOf
} from '../../../../../src/renderer/src/explorer/fuzzy'

const score = (path: string, input: string) => scoreOf(candidateOf(path), queryPieces(input))

describe('Unscharfe Suche in Pfaden (Q8)', () => {
  it('findet Zeichen in Reihenfolge, nicht unbedingt nebeneinander', () => {
    expect(score('src/main/terminals.ts', 'trmnl')).toBeDefined()
    expect(score('src/main/terminals.ts', 'lnmrt')).toBeUndefined()
  })

  it('nimmt durch Leerzeichen getrennte Teile in beliebiger Reihenfolge', () => {
    expect(score('src/renderer/src/explorer/fuzzy.ts', 'fuzzy renderer')).toBeDefined()
    expect(score('src/renderer/src/explorer/fuzzy.ts', 'fuzzy main')).toBeUndefined()
  })

  it('kennt Umlaute zerlegt und zusammengesetzt, Groß und klein', () => {
    expect(score('docs/Ü\u0308bersicht.md'.normalize('NFD'), 'übersicht')).toBeDefined()
    expect(score('Docs/README.md', 'readme')).toBeDefined()
  })

  it('zieht den ganzen Namen und Wortanfänge vor', () => {
    const paths = ['src/a/xtermlook.ts', 'src/terminal-look.ts', 'src/terminal/look/index.ts', 'look.ts']
    expect(fuzzyMatches(paths, 'look.ts', 10)[0]).toBe('look.ts')
    expect(score('src/terminalLook.ts', 'tl')!).toBeGreaterThan(score('src/xtaxl.ts', 'tl')!)
  })

  it('trennt mit / und \\ gleich', () => {
    expect(candidateOf('C:\\p\\datei.ts').nameStart).toBe(5)
    expect(candidateOf('/p/datei.ts').nameStart).toBe(3)
  })

  it('gibt ohne Eingabe die ersten zurück und hält die Grenze', () => {
    const paths = Array.from({ length: 30 }, (_, i) => `datei${i}.ts`)
    expect(fuzzyMatches(paths, '  ', 5)).toEqual(paths.slice(0, 5))
    expect(fuzzyMatches(paths, 'datei', 7)).toHaveLength(7)
  })

  it('BestHits: kürzerer Pfad gewinnt bei gleichen Punkten, zählt alle', () => {
    const hits = new BestHits<string>(2)
    hits.add('lang/b', 10, 6)
    hits.add('kurz', 10, 4)
    hits.add('schwach', 1, 7)
    hits.add('stark', 20, 5)
    expect(hits.values()).toEqual(['stark', 'kurz'])
    expect(hits.total).toBe(4)
  })
})
