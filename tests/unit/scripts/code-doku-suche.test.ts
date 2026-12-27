import { describe, expect, it } from 'vitest'
import { exportsOf, formatResult, searchDocs, type DocFiles } from '../../../scripts/lib/code-doku-suche.mjs'

const sources: Record<string, string> = {
  'src/a/read.ts': `/** Liest Dateien. Mehr dazu. */
import { x } from './x'

/** Liest eine Datei. Leere gelten als fehlend. */
export function readOne(path: string): string {
  return path
}

const hidden = 1
export const LIMIT: number = 3
export const readAll = (paths: string[]): string[] => paths
`,
  'src/a/only.ts': '/** Der einzige Export. */\nexport interface Only {\n  a: string\n}\n',
  'src/a/Card.vue':
    '<script setup lang="ts">\n/** Eine Karte. */\nimport { x } from \'./x\'\n</script>\n<template><p /></template>\n'
}
const files: DocFiles = {
  all: () => Object.keys(sources),
  containing: (text) =>
    Object.keys(sources).filter((file) => sources[file]!.toLowerCase().includes(text.toLowerCase())),
  read: (file) => sources[file]!,
  kind: (path) => (path in sources ? 'file' : path === 'src/a' ? 'folder' : undefined)
}

describe('exportsOf', () => {
  it('nennt nur Exporte, mit Zeile, Kommentar und Signatur ohne Rumpf', () => {
    expect(exportsOf('src/a/read.ts', sources['src/a/read.ts']!)).toEqual([
      {
        name: 'readOne',
        file: 'src/a/read.ts',
        line: 5,
        signature: 'export function readOne(path: string): string',
        doc: 'Liest eine Datei. Leere gelten als fehlend.'
      },
      { name: 'LIMIT', file: 'src/a/read.ts', line: 10, signature: 'export const LIMIT: number', doc: '' },
      {
        name: 'readAll',
        file: 'src/a/read.ts',
        line: 11,
        signature: 'export const readAll = (paths: string[]): string[] =>',
        doc: ''
      }
    ])
  })
})

describe('searchDocs', () => {
  it('findet ein Symbol mit genauem Namen', () => {
    const text = formatResult(searchDocs(files, 'readOne'))
    expect(text).toContain('src/a/read.ts:5')
    expect(text).toContain('Leere gelten als fehlend.')
    expect(text).not.toContain('return path')
  })

  it('nennt ohne genauen Treffer ähnliche Namen', () => {
    const result = searchDocs(files, 'read')
    expect(result).toMatchObject({ kind: 'similar', total: 2 })
    expect(formatResult(result)).toContain('Kein Export heißt „read“')
  })

  it('zeigt zu einer Datei Zweck und Exporte', () => {
    const text = formatResult(searchDocs(files, 'src/a/read.ts'))
    expect(text).toContain('Liest Dateien. Mehr dazu.')
    expect(text).toContain('- `readOne` (5) — Liest eine Datei.')
  })

  it('zeigt zu einem Ordner je Modul einen Satz, ohne Kopfkommentar den des einzigen Exports', () => {
    expect(searchDocs(files, 'src/a')).toMatchObject({
      modules: [
        { file: 'src/a/Card.vue', purpose: 'Eine Karte.' },
        { file: 'src/a/only.ts', purpose: 'Der einzige Export.' },
        { file: 'src/a/read.ts', purpose: 'Liest Dateien.' }
      ]
    })
  })

  it('findet eine Komponente über ihren Namen', () => {
    expect(searchDocs(files, 'Card')).toMatchObject({ kind: 'file', doc: 'Eine Karte.' })
  })

  it('sagt, wenn es nichts gibt', () => {
    expect(formatResult(searchDocs(files, 'nichtDa'))).toBe('Nichts gefunden zu „nichtDa“.')
  })
})
