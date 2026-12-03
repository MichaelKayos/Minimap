import { describe, expect, it } from 'vitest'
import { highlightCode } from './highlight'
import { languageOf } from './language'
import { renderMarkdown } from './markdown'

describe('languageOf', () => {
  it.each([
    ['navigation.ts', 'typescript'],
    ['App.VUE', 'vue'],
    ['main.mjs', 'javascript'],
    ['lauf.py', 'python'],
    ['ci.yml', 'yaml'],
    ['index.htm', 'html'],
    ['Info.plist', 'xml'],
    ['kopf.h', 'c'],
    ['start.command', 'shellscript'],
    ['.zshrc', 'shellscript'],
    ['.env.local', 'dotenv'],
    ['Dockerfile', 'docker'],
    ['Makefile', 'make'],
    ['README.md', 'markdown']
  ])('erkennt %s', (name, language) => {
    expect(languageOf(name)).toBe(language)
  })

  it.each(['notiz.txt', 'LICENSE', 'ts', 'daten.unbekannt'])('lässt %s als Text', (name) => {
    expect(languageOf(name)).toBeUndefined()
  })
})

describe('highlightCode', () => {
  it('färbt Code ein und maskiert ihn', async () => {
    const html = await highlightCode('const a = "<img src=x onerror=alert(1)>"', 'typescript')
    expect(html).toMatch(/^<pre/)
    expect(html).toContain('style="color:')
    expect(html).not.toContain('<img')
  })

  it('zeigt Text ohne bekannte Sprache', async () => {
    expect(await highlightCode('a < b', undefined)).toContain('a &#x3C; b')
  })
})

describe('renderMarkdown', () => {
  it('stellt Markdown dar, Code darin mit Farben', async () => {
    const html = await renderMarkdown('# Titel\n\n**fett**\n\n```ts\nconst a = 1\n```\n')
    expect(html).toContain('<h1>Titel</h1>')
    expect(html).toContain('<strong>fett</strong>')
    expect(html).toContain('style="color:')
  })

  it('zeigt HTML nur als Text', async () => {
    const html = await renderMarkdown(
      '<script>alert(1)</script>\n\nText <img src="https://example.org/a.png" onerror="alert(1)">'
    )
    expect(html).not.toMatch(/<(script|img)/)
    expect(html).toContain('&lt;script&gt;')
  })

  it('lädt keine Bilder, sondern nennt sie', async () => {
    const html = await renderMarkdown(
      '![Netz](https://example.org/a.png) ![<b>](bild.png) ![x](data:image/png;base64,AAAA)'
    )
    expect(html).not.toMatch(/<img|src=|<b>/)
    expect(html).toContain('Netz')
    expect(html).toContain('https://example.org/a.png')
  })

  it('behält nur Adressen aus dem Netz als Ziel und zeigt sie an', async () => {
    const html = await renderMarkdown('[Doku](https://example.org/doku "Harmlos")')
    expect(html).toContain('href="https://example.org/doku"')
    expect(html).toContain('title="https://example.org/doku"')
  })

  it.each(['andere.md', '/etc/passwd', '//example.org/x', 'file:///etc/passwd', 'mailto:a@b.de', '#unten'])(
    'gibt dem Link auf %s kein Ziel',
    async (target) => {
      expect(await renderMarkdown(`[Link](${target})`)).not.toContain('href=')
    }
  )

  it('macht aus einem Skript-Link keinen Link', async () => {
    expect(await renderMarkdown('[Link](javascript:alert(1))')).not.toContain('<a')
  })

  /** Die Zeilen je Code-Block, wie die Leseansicht sie nummeriert. */
  const linesPerBlock = (html: string): number[] =>
    html.split('<pre').slice(1).map((block) => block.split('<span class="line">').length - 1)

  it('teilt jeden Code-Block in Zeilen, ohne leere Zeile am Ende', async () => {
    const html = await renderMarkdown(
      [
        '```ts\nconst a = 1\nconst b = 2\n```',
        '```\nohne\nSprache\n\n```',
        '```unbekannt\n<b>eins</b>\n```',
        '```ts\n```'
      ].join('\n\n')
    )
    expect(linesPerBlock(html)).toEqual([2, 3, 1, 0])
    expect(html).not.toContain('<b>')
  })

  it('übernimmt die Sprache eines Code-Blocks nicht ins HTML', async () => {
    const html = await renderMarkdown('```"><img/src=x>\ncode\n```')
    expect(html).not.toContain('<img')
  })
})
