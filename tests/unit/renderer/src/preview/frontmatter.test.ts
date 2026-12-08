import { describe, expect, it } from 'vitest'
import { parseProperties, splitFrontmatter } from '../../../../../src/renderer/src/preview/frontmatter'
import { renderMarkdown } from '../../../../../src/renderer/src/preview/markdown'

describe('splitFrontmatter', () => {
  it('trennt den Kopf ab, auch mit CRLF und BOM', () => {
    const head = splitFrontmatter('﻿---\r\ntitle: Notiz\r\n---\r\n# Text\r\n')
    expect(head?.properties).toEqual([{ key: 'title', value: 'Notiz' }])
    expect(head?.body).toBe('# Text\r\n')
  })

  it('erkennt einen leeren Kopf', () => {
    expect(splitFrontmatter('---\n---\nText')).toEqual({ yaml: '', properties: [], body: 'Text' })
  })

  it.each(['Text\n---\na: 1\n---\n', '---\na: 1\nohne Ende', ' ---\na: 1\n---\n', '----\na: 1\n---\n'])(
    'sieht in %j keinen Kopf',
    (source) => {
      expect(splitFrontmatter(source)).toBeUndefined()
    }
  )
})

describe('parseProperties', () => {
  it('versteht Text, Zahlen, Wahrheitswerte, Listen und leere Werte', () => {
    expect(
      parseProperties(
        [
          'title: "Eine: Notiz"',
          "quote: 'it''s'",
          'count: 42',
          'done: true',
          'tags: [a, "b, c"]',
          'aliases:',
          '  - Erste',
          '  - Zweite # Kommentar',
          'leer:',
          'url: https://example.org/a#b'
        ].join('\n')
      )
    ).toEqual([
      { key: 'title', value: 'Eine: Notiz' },
      { key: 'quote', value: "it's" },
      { key: 'count', value: 42 },
      { key: 'done', value: true },
      { key: 'tags', value: ['a', 'b, c'] },
      { key: 'aliases', value: ['Erste', 'Zweite'] },
      { key: 'leer', value: null },
      { key: 'url', value: 'https://example.org/a#b' }
    ])
  })

  it('überspringt Leerzeilen und Kommentare und lässt leere Einträge einer Liste weg', () => {
    expect(
      parseProperties(['# Kopf', 'liste:', '  - 1', '', '  -', '  - true', '  - ~', 'danach: x', '', ''].join('\r\n'))
    ).toEqual([
      { key: 'liste', value: ['1', 'true'] },
      { key: 'danach', value: 'x' }
    ])
    expect(parseProperties('nur:\n  -\n  - null')).toEqual([{ key: 'nur', value: null }])
  })

  it.each([
    'liste:\n  - [a]',
    'liste:\n  - {a: 1}',
    'liste:\n  - |',
    'liste:\n  - "offen',
    'liste:\n  - a\n  weiter',
    'meta:\n  autor: A',
    'text: |\n  zwei\n  Zeilen',
    'a: &anker 1',
    'map: {a: 1}',
    'lang: eins\n  weiter',
    '- ohne Schlüssel'
  ])('gibt bei %j auf', (yaml) => {
    expect(parseProperties(yaml)).toBeUndefined()
  })
})

describe('renderMarkdown mit Kopf', () => {
  it('zeigt die Eigenschaften statt Linie und Überschrift', async () => {
    const html = await renderMarkdown('---\ntitle: Notiz\ntags: [eins, zwei]\ndone: false\n---\n# Text\n', {
      frontmatter: true
    })
    expect(html).toContain('class="properties"')
    expect(html).toContain('<span class="property-pill tag">eins</span>')
    expect(html).toContain('<input type="checkbox" disabled>')
    expect(html).not.toContain('<hr>')
    expect(html).toContain('<h1>Text</h1>')
  })

  it('benennt Überschrift und leere Werte in der Sprache der Oberfläche, die Schlüssel nicht', async () => {
    const source = '---\ntitel: Notiz\nleer:\n---\n'
    const german = await renderMarkdown(source, { frontmatter: true })
    expect(german).toContain('<summary>Eigenschaften</summary>')
    expect(german).toContain('<span class="property-empty">Leer</span>')
    const english = await renderMarkdown(source, { frontmatter: true, language: 'en' })
    expect(english).toContain('<summary>Properties</summary>')
    expect(english).toContain('<span class="property-empty">Empty</span>')
    expect(english).toContain('<span>titel</span>')
  })

  it('lässt Nachrichten ohne die Option unverändert', async () => {
    expect(await renderMarkdown('---\na: 1\n---\n')).toContain('<hr>')
  })

  it('zeigt unbekanntes YAML als Code, ohne den Zaun zu brechen', async () => {
    const html = await renderMarkdown('---\nmeta:\n  x: "```"\n---\nRest', { frontmatter: true })
    expect(html).toMatch(/^<pre/)
    expect(html).not.toContain('class="properties"')
    expect(html).toContain('<p>Rest</p>')
  })

  it('maskiert Schlüssel, Werte und Listen', async () => {
    const html = await renderMarkdown(
      '---\n"<script>": "\\"><img src=x>"\nliste: ["<b>x</b>"]\ntags:\n  - "<i>"\n---\n',
      { frontmatter: true }
    )
    expect(html).not.toMatch(/<(script|img|b|i)[\s>]/)
    expect(html).toContain('&lt;script&gt;')
  })

  it('verlinkt nur Adressen aus dem Netz', async () => {
    const html = await renderMarkdown('---\nquelle: https://example.org\nlokal: javascript:alert(1)\n---\n', {
      frontmatter: true
    })
    expect(html).toContain('href="https://example.org"')
    expect(html).not.toContain('href="javascript')
  })
})
