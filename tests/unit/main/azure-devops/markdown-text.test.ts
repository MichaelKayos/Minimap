/** Fremde Felder werden einfaches Markdown (azure-devops/03): lesbar, und nichts darin wird HTML, Bild oder fremder Link. */
import * as fc from 'fast-check'
import MarkdownIt from 'markdown-it'
import { describe, expect, it } from 'vitest'
import { createFieldMarkdown } from '@src/main/azure-devops/markdown-text'

const field = createFieldMarkdown()
const html = (text: string) => field({ text, format: 'html' })
const markdown = (text: string) => field({ text, format: 'markdown' })

describe('HTML wird einfaches Markdown', () => {
  it.each([
    ['<div>Eins</div><div>Zwei &amp; drei</div>', 'Eins\n\nZwei & drei'],
    ['<h1>Ziel</h1><p>Text</p>', '### Ziel\n\nText'],
    ['<p>a <b>fett </b>und <i>kursiv</i>, <code>x &lt; y</code></p>', 'a **fett** und *kursiv*, `x < y`'],
    [
      '<ul><li>Eins</li><li>Zwei<ul><li>Zwei a</li></ul></li></ul><p>Danach</p>',
      '- Eins\n- Zwei\n  - Zwei a\n\nDanach'
    ],
    ['<ul><li>Eins</li><ul><li>Darin</li></ul></ul>', '- Eins\n  - Darin'],
    ['<ol><li>Eins</li><li><p>Zwei</p><p>Mehr</p></li></ol>', '1. Eins\n2. Zwei\n\n   Mehr'],
    ['Zeile<br>Umbruch<br><br>Absatz', 'Zeile\\\nUmbruch\n\nAbsatz'],
    ['<pre><code>a\n  b `c` ```\n</code></pre>', '````\na\n  b `c` ```\n````'],
    ['<a href="https://example.org/a?b=1&amp;c=(2)">Seite</a>', '[Seite](https://example.org/a?b=1&c=%282%29)'],
    ['<table><tr><td>A</td><td>B</td></tr><tr><td>C</td></tr></table>', 'A B\n\nC'],
    ['Gr&ouml;&szlig;e&nbsp;5 &unbekannt;', 'Größe 5 \\&unbekannt;'],
    ['<p>  </p><div><br></div>', '']
  ])('%s', (text, expected) => {
    expect(html(text)).toBe(expected)
  })

  it('nimmt ein Feld ohne Format mit Tags als HTML, sonst als Markdown', () => {
    expect(field({ text: '<div>**a**</div>' })).toBe('\\*\\*a\\*\\*')
    expect(field({ text: '**a** und 3 < 4' })).toBe('**a** und 3 &lt; 4')
  })

  it('behält Überschriften, Listen und Code aus Markdown', () => {
    expect(markdown('# Ziel\n\n- a\n- b\n\n```js\nx()\n```')).toBe('### Ziel\n\n- a\n- b\n\n```\nx()\n```')
  })
})

/** Alles, was ein Renderer mit eingeschaltetem HTML daraus machen könnte. */
const rendered = (text: string) => new MarkdownIt({ html: true, linkify: true }).render(text)
const attacks = [
  'https://e.example/<img src=x>',
  'https://e.example/[x](javascript:alert(1))',
  '<script>alert(1)</script>',
  '<img src="https://evil.example/p.png" onerror="alert(1)">',
  '<img src=x onerror=alert(1) alt="Bild">',
  '<a href="javascript:alert(1)">klick</a>',
  '<a href="java&#115;cript:alert(1)">klick</a>',
  '<a href="file:///etc/passwd">klick</a>',
  '<a href="https://example.org/)<img src=x>">klick</a>',
  '<iframe src="https://evil.example"></iframe><style>@import "https://evil.example"</style>',
  '&lt;img src=https://evil.example/p.png&gt;',
  '![x](https://evil.example/p.png)',
  '![x][r]\n\n[r]: https://evil.example/p.png',
  '[klick](javascript:alert(1))',
  '<javascript:alert(1)>',
  '\\<img src=x>',
  'a!<a href="https://example.org/p.png">b</a>',
  '\\<a href="https://example.org">b</a>',
  '<b>&</b>lt;img src=x&gt; &<i></i>lt;b&gt;',
  '`<img src=x>',
  '``` \n<img src=x>',
  '<pre>```\n<img src=x>\n</pre>',
  '<img src=x',
  '<!-- <img src=x>',
  '<<img src=x>>',
  'https://e.example/<code>)![<a href="https://e.example/p.png"># ',
  'https://e.example/<b>[x](javascript:alert(1))</b>'
]

/** Übrig bleiben nur die Tags, die einfaches Markdown ergibt, und Links mit `http(s)`. */
function expectHarmless(text: string): void {
  for (const format of ['html', 'markdown', undefined] as const) {
    const output = rendered(field({ text, format }))
    const tags = Array.from(output.matchAll(/<\/?([a-z][a-z0-9]*)/gi), ([, name]) => name)
    expect(tags.filter((name) => !/^(?:p|a|code|pre|strong|em|br|ul|ol|li|h[3-6])$/.test(name ?? ''))).toEqual([])
    for (const [, href] of output.matchAll(/href="([^"]*)"/g)) expect(href).toMatch(/^https?:\/\//)
  }
}

describe('Bösartige Beispiele bleiben Text', () => {
  it.each(attacks)('%s', expectHarmless)

  it('auch beliebig zusammengesetzt', async () => {
    const parts = [
      '<img src=x>',
      '![',
      '](',
      'https://e.example/',
      ')',
      '[',
      ']',
      '[r]: ',
      'javascript:x',
      '<',
      '>',
      '\\',
      '`'
    ]
    const more = [
      '```\n',
      '\n',
      '\n\n',
      ' ',
      '    ',
      '<b>',
      '</b>',
      '<pre>',
      '</pre>',
      '<code>',
      '</code>',
      '<li>',
      '<ul>',
      '</ul>'
    ]
    const rest = [
      '<br>',
      '<a href="https://e.example/a">',
      '</a>',
      '&lt;',
      '&#33;',
      '&',
      'lt;',
      '!',
      '*',
      '_',
      '-',
      '# ',
      '1. ',
      'a',
      '"',
      '|'
    ]
    const text = fc.array(fc.constantFrom(...parts, ...more, ...rest), { maxLength: 14 }).map((all) => all.join(''))
    await fc.assert(fc.property(text, expectHarmless), { numRuns: 1000 })
  })

  it('macht aus Bildern Links und lädt nichts nach', () => {
    expect(html('<img src="https://example.org/p.png" alt="Skizze">')).toBe('[Skizze](https://example.org/p.png)')
    expect(html('<img src="https://example.org/p.png">')).toBe('[https://example.org/p.png](https://example.org/p.png)')
    expect(html('<img src="data:image/png;base64,AAAA" alt="Skizze">')).toBe('Skizze')
    expect(markdown('![Skizze](https://example.org/p.png)')).toBe('[Skizze](https://example.org/p.png)')
  })

  it.each([
    ['# kein Titel', '\\# kein Titel'],
    ['- kein Punkt', '\\- kein Punkt'],
    ['1. kein Punkt', '1\\. kein Punkt'],
    ['> kein Zitat', '\\> kein Zitat'],
    ['---', '\\---'],
    ['a | b', 'a \\| b'],
    ['snake_case und C:\\temp', 'snake_case und C:\\temp']
  ])('Text, der nur wie Markdown aussieht: %s', (text, expected) => {
    expect(html(text)).toBe(expected)
  })

  it('entfernt Steuerzeichen und Zeichen, die die Schreibrichtung umkehren', () => {
    expect(html('a\u202Eb\u0007c\u200Bd\uD800')).toBe('abcd\uFFFD')
  })

  it.each([
    ['offene Tags', '<a '.repeat(200_000)],
    ['offene Kommentare', '<!--'.repeat(200_000)],
    ['offene Anführungszeichen', '<a "'.repeat(200_000)],
    ['tiefe Listen', '<ul><li>x'.repeat(50_000)],
    [
      'ein langer Link über viele Absätze',
      `<a href="https://example.org/${'a'.repeat(100_000)}">${'<p>x'.repeat(50_000)}`
    ],
    ['Leerraum', `<pre>a${' '.repeat(300_000)}b</pre>${' '.repeat(300_000)}x`],
    ['Schrägstriche', '\\'.repeat(300_000)]
  ])('wächst nicht über das Mehrfache der Eingabe: %s', (_, text) => {
    expect(html(text).length).toBeLessThan(text.length * 20)
  })
})

it.each(['pre', 'code'])('sehr viele Zeichen „`“ in <%s> brechen nicht ab', (tag) => {
  const code = 'a` '.repeat(300_000).trimEnd()
  expect(html(`<${tag}>${code}</${tag}>`)).toContain(code)
})
