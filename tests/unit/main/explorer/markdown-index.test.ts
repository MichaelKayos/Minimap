import { deferred } from '@tests/support/deferred'
import { parse } from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath, entryPath, connectionIdSchema } from '@src/shared/brands'
import { createMarkdownIndexes } from '@src/main/explorer/markdown-index'
import { createDataFolder } from '@src/main/data-folder'
import { createParser, referencesOf } from '@src/main/explorer/markdown-references'
import { memoryFiles } from '../../../fakes/memory-files'

const root = absolutePath('/projekt')

const owner = { kind: 'owner' } as const
const guest = { kind: 'external' } as const

function projectData() {
  return createDataFolder({
    folder: '/projekt/daten',
    platform: 'posix',
    sandboxes: '/projekt/daten/sandboxes',
    personalFiles: [],
    credentialFiles: () => ({ patterns: ['pass.md', 'intern/'], exceptions: [] }),
    places: {
      async placeOf(name) {
        const path = name.replaceAll('\\', '/').replace('/alias/', '/daten/')
        return { path, ids: [], missing: 0 }
      },
      linksIn: async () => [],
      isCheckout: async (folder) => folder.replaceAll('\\', '/') === '/projekt/sub',
      holds: async () => false,
      checkoutHolds: async () => false
    }
  })
}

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
    const index = createMarkdownIndexes({ files })(root).for(owner)
    expect(read).not.toHaveBeenCalled()
    const { documents } = await index.suggestions()
    expect(documents.map((doc) => doc.path).sort()).toEqual([
      '.minimap/azure-devops/notiz.md',
      '.scratch/a/issues/01.md',
      '.scratch/a/spec.markdown',
      'docs/adr/a.MD',
      'docs/neu.privat.md'
    ])
    expect(read).toHaveBeenCalledTimes(7)
    const ticket = entryPath('.scratch/a/issues/01.md')
    const spec = entryPath('.scratch/a/spec.markdown')
    expect(documents.find((doc) => doc.path === ticket)?.headings).toEqual(['Eins'])
    expect(documents.find((doc) => doc.path === spec)?.headings).toEqual(['Plan'])
    expect((await index.links(ticket)).outgoing).toMatchObject([
      { target: '../../../docs/adr/a.md#ziel', kind: 'link', line: 3 },
      { target: 'Plan#Start', kind: 'wiki', line: 3 }
    ])
    expect((await index.links(spec)).outgoing).toEqual([])
  })

  it('erhält Zeile und Ebene formatierter Überschriften', () => {
    const doc = referencesOf(createParser(), entryPath('01.md'), '# **Eins**')
    expect(doc.headings).toEqual([{ text: 'Eins', line: 1, level: 1 }])
  })

  it('liest nach Änderungen und Umbenennen nur betroffene Dokumente und entfernt gelöschte', async () => {
    const files = memoryFiles({ 'a.md': '# A', 'b.md': '# B', 'c.md': '# C', 'd.md': '# D' })
    const index = createMarkdownIndexes({ files })(root).for(owner)
    const first = await index.suggestions()
    await files.remove(root, entryPath('c.md'))
    await files.remove(root, entryPath('d.md'))
    await files.writeText(root, entryPath('umbenannt.md'), '# C', 'any')
    await files.writeText(root, entryPath('b.md'), '# Neu', 'any')
    const read = vi.spyOn(files, 'readText')
    const next = await index.suggestions()
    expect(next.documents.map((doc) => doc.path)).toEqual(['a.md', 'b.md', 'umbenannt.md'])
    expect(next.documents[0]).toEqual(first.documents[0])
    expect(next.documents[1]?.headings).toEqual(['Neu'])
    expect(read.mock.calls.map((call) => call[1])).toEqual(['b.md', 'umbenannt.md'])
  })

  it('teilt einen Durchlauf zwischen zwei Fenstern und einem Gast und endet mit der Umgebung', async () => {
    const files = memoryFiles({ 'x.md': '# A' })
    const create = createMarkdownIndexes({ files })
    const service = create(root)
    const list = vi.spyOn(files, 'list')
    const read = vi.spyOn(files, 'readText')
    const index = service.for({ kind: 'owner', window: parse(connectionIdSchema, 'a') })
    const results = await Promise.all([
      index.suggestions(),
      service.for({ kind: 'owner', window: parse(connectionIdSchema, 'b') }).suggestions(),
      service.for(guest).suggestions()
    ])
    for (const result of results) expect(result.documents[0]?.headings).toEqual(['A'])
    expect(list).toHaveBeenCalledTimes(1)
    expect(read).toHaveBeenCalledTimes(1)
    const pending = index.suggestions()
    service.dispose?.()
    expect((await pending).documents).toEqual([])
    expect((await index.suggestions()).documents).toEqual([])
    expect((await service.for(owner).links(entryPath('x.md'))).truncated).toBe(true)
    const other = create(absolutePath('/anderes')).for(owner)
    read.mockResolvedValueOnce({ text: '# B', version: 'b' })
    expect((await other.suggestions()).documents[0]?.headings).toEqual(['B'])
  })

  it('verwirft den Index beim Schließen während der letzten Dokumentprüfung', async () => {
    const dataFolder = projectData()
    const started = deferred<void>()
    const decision = deferred<boolean>()
    vi.spyOn(dataFolder.explorer ?? dataFolder, 'credentialsIn').mockResolvedValue(() => {
      started.resolve()
      return decision.promise
    })
    const files = Object.assign(memoryFiles({ 'a.md': '# A' }), { dataFolder })
    const service = createMarkdownIndexes({ files })(root)
    const result = service.for(guest).suggestions()
    await started.promise
    service.dispose?.()
    decision.resolve(false)
    expect(await result).toEqual({ documents: [], files: [], truncated: true })
  })

  it.each([true, false])(
    'schützt Namen, Überschriften, Linkziele und Kontext am selben Index (Gast zuerst: %s)',
    async (guestFirst) => {
      const dataFolder = projectData()
      const files = Object.assign(
        memoryFiles({
          'a.md': '# A\n## daten/privat.md\n\n[Zu](daten/privat.md) [Offen](b.md)\n\n[[privat]]\n\n[Alias](alias/x.md)',
          'b.md': '# B',
          'daten/privat.md': '# Geheim\n[Hier](../a.md)',
          'daten/x.txt': '',
          'frei.txt': '',
          'sub/intern/privat.md': '# Intern\n[Hier](../../a.md)',
          'pass.md': '# Passwort\n[Hier](a.md)'
        }),
        { dataFolder }
      )
      const read = vi.spyOn(files, 'readText')
      const service = createMarkdownIndexes({ files })(root)
      const outside = service.for(guest)
      const inside = service.for(owner)
      const a = entryPath('a.md')
      if (guestFirst) expect((await outside.suggestions()).documents).toHaveLength(2)
      expect((await inside.suggestions()).documents).toHaveLength(5)
      expect((await inside.links(a)).incoming).toHaveLength(3)
      expect((await inside.links(a)).outgoing).toHaveLength(4)
      expect(await outside.suggestions()).toEqual({
        documents: [
          { path: 'a.md', headings: ['A'] },
          { path: 'b.md', headings: ['B'] }
        ],
        files: ['frei.txt'],
        truncated: false
      })
      const links = await outside.links(a)
      expect(links.incoming).toEqual([])
      expect(links.outgoing.map((link) => link.target)).toEqual(['b.md'])
      expect(JSON.stringify(links)).not.toContain('privat')
      expect((await outside.links(entryPath('daten/privat.md'))).incoming).toEqual([])
      expect((await inside.links(a)).outgoing).toHaveLength(4)
      expect(read).toHaveBeenCalledTimes(5)
    }
  )

  it('begrenzt die Vorschläge gemeinsam auf 10000 Überschriften', async () => {
    const files = memoryFiles({ 'a.md': '# A\n'.repeat(10000), 'b.md': '# B' })
    const result = await createMarkdownIndexes({ files })(root).for(owner).suggestions()
    expect(result.truncated).toBe(true)
    expect(result.documents.map((doc) => doc.headings.length)).toEqual([10000, 0])
  })

  it('überspringt Verweise und meldet unlesbare Inhalte als unvollständig', async () => {
    const files = memoryFiles({ 'kein-text.md': new Uint8Array([0]) })
    vi.spyOn(files, 'list').mockResolvedValue([
      { kind: 'file', name: 'kein-text.md' },
      { kind: 'link', name: 'extern.md' }
    ])
    const read = vi.spyOn(files, 'readText')
    const index = createMarkdownIndexes({ files })(root).for(owner)
    expect(await index.suggestions()).toEqual({
      documents: [],
      files: [],
      truncated: true
    })
    expect(read).toHaveBeenCalledTimes(1)
  })
})
