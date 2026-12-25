import { join } from 'node:path'
import { rolldown } from 'rolldown'
import { describe, expect, it } from 'vitest'
import {
  areaFolders,
  featureShape,
  isFolderName,
  ticketFiles,
  ticketTarget,
  visibleEntries
} from '@src/shared/workflow/board-folders'

describe('ticketTarget', () => {
  it.each([
    ['.scratch/f/issues/01-a.md', '.scratch/f/issues/01-a.md'],
    ['.scratch/f/issues/sub/01-a.md', undefined],
    ['other/f/issues/01-a.md', undefined],
    ['.scratch/f/spec.md', undefined],
    ['../x/.scratch/f/issues/01-a.md', undefined]
  ])('%s', (path, expected) => expect(ticketTarget('.scratch', path)).toBe(expected))
})

describe('Namen und Ordner', () => {
  it('isFolderName', () => {
    expect(isFolderName('feature')).toBe(true)
    expect(isFolderName('a/b')).toBe(false)
    expect(isFolderName('./a')).toBe(false)
  })
  it('visibleEntries lässt Verstecktes weg und zählt Verweise zu beiden', () => {
    expect(
      visibleEntries([
        { name: '.git', kind: 'folder' },
        { name: 'b', kind: 'folder' },
        { name: 'a.md', kind: 'file' },
        { name: 'l', kind: 'link' }
      ])
    ).toEqual({ folders: ['b', 'l'], files: ['a.md', 'l'] })
  })
  it('featureShape: ohne spec, map und issues ist es kein Feature', () => {
    expect(featureShape({ folders: [], files: ['x.md'] }, undefined)).toBeUndefined()
    // `releases/` mit nur `plan/` darin (releases/03, Festlegung 4).
    expect(featureShape({ folders: ['plan'], files: [] }, undefined)).toBeUndefined()
    expect(featureShape({ folders: [], files: ['spec.md'] }, undefined)).toEqual({
      hasSpec: true,
      hasMap: false,
      issueEntries: undefined
    })
    expect(featureShape({ folders: ['issues'], files: [] }, { files: [] })).toEqual({
      hasSpec: false,
      hasMap: false,
      issueEntries: { files: [] }
    })
  })
  it('areaFolders: der Ordner der Ideen ist kein Bereich', () => {
    expect(areaFolders({ folders: ['alpha', 'ideen', 'ideen-lab'] })).toEqual(['alpha', 'ideen-lab'])
  })
  it('ticketFiles: nur nummerierte Markdown-Dateien, ohne issues/ keine', () => {
    expect(ticketFiles({ files: ['01-a.md', '02-b.txt', 'notiz.md', '10-C.MD'] })).toEqual(['01-a.md', '10-C.MD'])
    expect(ticketFiles(undefined)).toEqual([])
  })
})

it('ein Bündel nur aus den Lesehelfern enthält kein Modul aus dem Katalog der Texte', async () => {
  const bundle = await rolldown({
    input: join(process.cwd(), 'src/shared/workflow/board-folders.ts'),
    platform: 'node'
  })
  try {
    const { output } = await bundle.generate({ format: 'esm', codeSplitting: false })
    const modules = output[0].moduleIds.map((id) => id.replaceAll('\\', '/'))
    expect(modules.some((id) => id.endsWith('src/shared/workflow/markdown.ts'))).toBe(true)
    expect(modules.filter((id) => id.includes('/src/shared/i18n/'))).toEqual([])
  } finally {
    await bundle.close()
  }
})
