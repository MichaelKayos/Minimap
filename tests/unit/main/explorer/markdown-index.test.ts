import { describe, expect, it, vi } from 'vitest'
import { absolutePath, entryPath } from '@src/shared/brands'
import { createFileSearch } from '@src/main/explorer/file-search'
import { ConnectionScope } from '@src/main/page/connection-scope'
import { memoryFiles } from '../../../fakes/memory-files'

const root = absolutePath('/projekt')

describe('Lokaler Markdown-Index (dateien/61)', () => {
  it('erfasst Tickets, Specs und ADRs, überspringt interne und ignorierte Dateien schon beim Lesen', async () => {
    const files = memoryFiles({
      '.gitignore': '*.privat.md\ncache/\n',
      '.scratch/a/issues/01.md': '# **Eins**\n\n[ADR](../../../docs/adr/a.md#ziel) und [[Plan#Start|Los]]',
      '.scratch/a/spec.markdown': 'Plan\n====\n\n`[[kein Link]]`',
      'docs/adr/a.MD': '## Ziel',
      '.git/info/a.md': '',
      '.minimap/reviews/notes/x.md': '',
      '.minimap/azure-devops/backlog/7.md': '# Fremder Text',
      '.minimap/azure-devops/notiz.md': '# Eigener Text',
      'build/x.md': '',
      'dist/x.md': '',
      'src/node_modules/x.md': '',
      'cache/x.md': '',
      'docs/alt.privat.md': '',
      'docs/.gitignore': '!neu.privat.md',
      'docs/neu.privat.md': '',
      'docs/alt.txt': ''
    })
    const read = vi.spyOn(files, 'readText')
    const { markdownOf } = createFileSearch()
    expect(read).not.toHaveBeenCalled()
    const { documents } = await markdownOf(files, root, new ConnectionScope(vi.fn()))
    expect(documents.map((doc) => doc.path).sort()).toEqual([
      '.minimap/azure-devops/notiz.md',
      '.scratch/a/issues/01.md',
      '.scratch/a/spec.markdown',
      'docs/adr/a.MD',
      'docs/neu.privat.md'
    ])
    expect(read).toHaveBeenCalledTimes(7)
    expect(documents.find((doc) => doc.path.endsWith('01.md'))).toMatchObject({
      headings: [{ text: 'Eins', line: 1, level: 1 }],
      links: [
        { target: '../../../docs/adr/a.md#ziel', kind: 'link', line: 3 },
        { target: 'Plan#Start', kind: 'wiki', line: 3 }
      ]
    })
    expect(documents.find((doc) => doc.path.endsWith('.markdown'))).toMatchObject({
      headings: [{ text: 'Plan' }],
      links: []
    })
  })
  it('liest nach Änderungen und Umbenennen nur betroffene Dokumente und entfernt gelöschte', async () => {
    const files = memoryFiles({ 'a.md': '# A', 'b.md': '# B', 'c.md': '# C', 'd.md': '# D' })
    const scope = new ConnectionScope(vi.fn())
    const { markdownOf } = createFileSearch()
    const first = await markdownOf(files, root, scope)
    const changed = memoryFiles({ 'a.md': '# A', 'b.md': '# B', 'umbenannt.md': '# C' })
    await changed.writeText(root, entryPath('b.md'), '# Neu', 'any')
    const read = vi.spyOn(changed, 'readText')
    const next = await markdownOf(changed, root, scope)
    expect(next.documents.map((doc) => doc.path)).toEqual(['a.md', 'b.md', 'umbenannt.md'])
    expect(next.documents[0]).toBe(first.documents[0])
    expect(next.documents[1]?.headings[0]?.text).toBe('Neu')
    expect(read.mock.calls.map((call) => call[1])).toEqual(['b.md', 'umbenannt.md'])
  })

  it('trennt Umgebungen trotz gleichem Dateinamen und Stempel und beendet laufende Abfragen mit dem Fenster', async () => {
    const a = memoryFiles({ 'x.md': '# A' })
    const b = memoryFiles({ 'x.md': '# B' })
    const other = absolutePath('/anderes')
    const scopeA = new ConnectionScope(vi.fn())
    const scopeB = new ConnectionScope(vi.fn())
    const { markdownOf } = createFileSearch()
    const read = vi.spyOn(a, 'readText')
    const [one, two] = await Promise.all([markdownOf(a, root, scopeA), markdownOf(a, root, scopeA)])
    expect(one.documents[0]?.headings[0]?.text).toBe('A')
    expect(one).toBe(two)
    expect(read).toHaveBeenCalledTimes(1)
    const pending = markdownOf(a, root, scopeA)
    scopeA.dispose()
    expect((await pending).documents).toEqual([])
    expect((await markdownOf(a, root, scopeA)).documents).toEqual([])
    expect((await markdownOf(b, other, scopeB)).documents[0]?.headings[0]?.text).toBe('B')
    expect((await markdownOf(a, root, scopeB)).documents[0]?.headings[0]?.text).toBe('A')
    scopeB.dispose()
  })

  it('überspringt Verweise und meldet unlesbare Inhalte als unvollständig', async () => {
    const files = memoryFiles({ 'kein-text.md': new Uint8Array([0]) })
    vi.spyOn(files, 'list').mockResolvedValue([
      { kind: 'file', name: 'kein-text.md' },
      { kind: 'link', name: 'extern.md' }
    ])
    const read = vi.spyOn(files, 'readText')
    const { markdownOf } = createFileSearch()
    expect(await markdownOf(files, root, new ConnectionScope(vi.fn()))).toEqual({
      documents: [],
      files: [],
      truncated: true
    })
    expect(read).toHaveBeenCalledTimes(1)
  })
})
