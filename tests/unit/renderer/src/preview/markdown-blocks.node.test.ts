import { describe, expect, it } from 'vitest'
import { runJob } from '@src/renderer/src/preview/run-job'

const read = (text: string) => runJob({ kind: 'markdown', profile: 'file', text, uiLanguage: 'de' })

describe('Quellbereiche der Markdown-Datei', () => {
  it('trifft nach YAML mit BOM und CRLF beide gleichnamigen Überschriften, Absatz und Code', async () => {
    const title = '# Einführung'
    const paragraph = 'Grüße 👋\r\naus Köln'
    const code = '~~~ts\r\nconst ö = 1\r\n~~~'
    const text = ['\uFEFF---', 'ort: München', '---', title, '', paragraph, '', title, code].join('\r\n')
    const { blocks, html } = await read(text)
    expect(
      blocks?.map(({ kind, startLine, endLine, start, end }) => [kind, startLine, endLine, text.slice(start, end)])
    ).toEqual([
      ['heading', 4, 4, title],
      ['paragraph', 6, 7, paragraph],
      ['heading', 9, 9, title],
      ['code', 10, 12, code]
    ])
    expect(blocks?.[2]?.start).toBe(text.lastIndexOf(title))
    expect(html?.match(/data-source-block="\d+"/g)).toEqual(blocks?.map(({ id }) => `data-source-block="${id}"`))
  })

  it('ordnet auch enge verschachtelte Listen einzeln zu', async () => {
    const lines = ['- außen', '  - innen', '  - nochmals', '- Schluss']
    const text = lines.join('\n') + '\n'
    const { blocks, html } = await read(text)
    expect(blocks?.map(({ start, end }) => text.slice(start, end))).toEqual(lines)
    expect(html?.match(/<li data-source-block=/g)).toHaveLength(4)
  })

  it('ignoriert den künstlichen Codezaun für unbekanntes YAML und findet eingerückten Code', async () => {
    const text = '---\ngruppe:\n  name: Eins\n---\n    code\n'
    const { blocks } = await read(text)
    expect(blocks).toEqual([
      expect.objectContaining({
        kind: 'code',
        startLine: 5,
        endLine: 5,
        start: text.indexOf('    code'),
        end: text.length - 1
      })
    ])
  })

  it('unterscheidet leere Dateien von Nachrichten ohne Zuordnung', async () => {
    expect((await read('')).blocks).toEqual([])
    expect(
      (await runJob({ kind: 'markdowns', profile: 'chat', texts: ['# Titel'], uiLanguage: 'de' })).blocks
    ).toBeUndefined()
  })
})
