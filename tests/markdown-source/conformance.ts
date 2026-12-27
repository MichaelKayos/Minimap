/**
 * Konformitätssuite für Adapter des Ports `MarkdownSource` (Quelle eines Imports,
 * workflow-board/60): Der Node-Adapter und der Ersatz im Speicher bestehen
 * dieselben Fälle. Ein Adapter bringt nur eine Fabrik mit, die einen Baum
 * anlegt; Pfade im Baum sind relativ mit `/`, `src` ist die Quelle.
 */
import { describe, expect, it } from 'vitest'
import type { MarkdownSource, MarkdownSourceLimits } from '../../src/main/ports/markdown-source'

export interface MarkdownSourceSetup {
  source: MarkdownSource
  /** Ein Pfad im Baum als voller Pfad. */
  at(path: string): string
  /** Alle Dateien des Baums mit Inhalt, zum Vergleich vor und nach dem Lesen. */
  contents(): Promise<Record<string, string>>
}

export type MarkdownSourceFactory = (tree: Record<string, string | Uint8Array>) => Promise<MarkdownSourceSetup>

const limits: MarkdownSourceLimits = { maxFiles: 100, maxFileBytes: 1000, maxTotalBytes: 10_000 }

export function markdownSourceConformance(name: string, create: MarkdownSourceFactory): void {
  describe(`MarkdownSource (${name})`, () => {
    it('liest rekursiv nur Markdown, ohne .obsidian, .trash, .git und node_modules in jeder Tiefe, nach Pfad', async () => {
      const setup = await create({
        'src/b.md': 'B',
        'src/a/x.md': 'X',
        'src/a/GROSS.MD': 'G',
        'src/a/bild.png': 'kein Markdown',
        'src/notiz.txt': 'kein Markdown',
        'src/.obsidian/app.md': 'nein',
        'src/.trash/alt.md': 'nein',
        'src/.git/HEAD.md': 'nein',
        'src/tief/node_modules/p.md': 'nein',
        'src/tief/.obsidian/q.md': 'nein'
      })
      expect(await setup.source.readMarkdown(setup.at('src'), limits)).toEqual({
        files: [
          { path: 'a/GROSS.MD', text: 'G' },
          { path: 'a/x.md', text: 'X' },
          { path: 'b.md', text: 'B' }
        ],
        skipped: []
      })
    })

    it('Pfade in NFC, auch wenn das System die Namen in NFD liefert', async () => {
      const setup = await create({ ['src/Dom\u0061\u0308ne/Leser.md']: 'L' })
      const read = await setup.source.readMarkdown(setup.at('src'), limits)
      expect(read).toEqual({ files: [{ path: 'Dom\u00e4ne/Leser.md', text: 'L' }], skipped: [] })
    })

    it('eine zu große oder nicht lesbare Datei steht mit Grund daneben, der Rest wird gelesen', async () => {
      const setup = await create({
        'src/gut.md': 'ok',
        'src/gross.md': 'x'.repeat(1001),
        'src/binaer.md': new Uint8Array([0xff, 0xfe, 0x00, 0x41])
      })
      expect(await setup.source.readMarkdown(setup.at('src'), limits)).toEqual({
        files: [{ path: 'gut.md', text: 'ok' }],
        skipped: [
          { path: 'binaer.md', reason: 'not-text' },
          { path: 'gross.md', reason: 'too-large' }
        ]
      })
    })

    it('mehr Dateien als erlaubt oder zusammen zu groß: der ganze Ordner wird abgewiesen', async () => {
      const setup = await create({ 'src/a.md': 'a'.repeat(600), 'src/b.md': 'b'.repeat(600), 'src/c.md': 'c' })
      expect(await setup.source.readMarkdown(setup.at('src'), { ...limits, maxFiles: 2 })).toEqual({
        reason: 'too-many'
      })
      expect(await setup.source.readMarkdown(setup.at('src'), { ...limits, maxTotalBytes: 1000 })).toEqual({
        reason: 'too-large'
      })
    })

    it('fehlt der Ordner oder ist er eine Datei, kommt der Grund', async () => {
      const setup = await create({ 'datei.md': 'x' })
      expect(await setup.source.readMarkdown(setup.at('fehlt'), limits)).toEqual({ reason: 'missing' })
      expect(await setup.source.readMarkdown(setup.at('datei.md'), limits)).toEqual({ reason: 'not-a-folder' })
    })

    it('ein leerer Ordner ergibt keine Dateien', async () => {
      const setup = await create({ 'src/bild.png': 'x' })
      expect(await setup.source.readMarkdown(setup.at('src'), limits)).toEqual({ files: [], skipped: [] })
    })

    it('liest nur: die Quelle ist danach unverändert', async () => {
      const setup = await create({ 'src/a.md': '---\ntype: PBI\n---\nText', 'src/.obsidian/app.json': '{}' })
      const before = await setup.contents()
      await setup.source.readMarkdown(setup.at('src'), limits)
      expect(await setup.contents()).toEqual(before)
    })
  })
}
