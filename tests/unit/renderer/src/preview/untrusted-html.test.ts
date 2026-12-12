/**
 * Sicherheitsprüfung der drei `v-html` (codebase-quality/88): Markdown und Code kommen aus
 * fremden Dateien der Umgebung. Das HTML aus `preview/markdown.ts` und `preview/highlight.ts`
 * wird hier als DOM gelesen und Element für Element geprüft. Die CSP der Seite fängt manches
 * zusätzlich ab; darauf verlässt sich dieser Test nicht.
 */
import { describe, expect, it } from 'vitest'
import { highlightCode } from '@src/renderer/src/preview/highlight'
import { renderMarkdown } from '@src/renderer/src/preview/markdown'

/** Was eine fremde Datei versuchen könnte. */
const PAYLOADS = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '<a href="javascript:alert(1)">Link</a>',
  '<iframe src="https://example.org"></iframe>',
  '<svg onload=alert(1)></svg>',
  '<span style="background:url(javascript:alert(1))">Text</span>'
]

/** Elemente, die Skript ausführen, etwas laden oder einbetten. */
const FORBIDDEN_TAGS = new Set([
  'script',
  'iframe',
  'frame',
  'object',
  'embed',
  'img',
  'image',
  'foreignobject',
  'link',
  'meta',
  'base',
  'style',
  'form',
  'video',
  'audio',
  'source'
])
/** Attribute mit einer Adresse; erlaubt sind nur Ziele im Netz und Sprünge im Dokument. */
const ADDRESS_ATTRIBUTES = new Set(['href', 'xlink:href', 'src', 'srcset', 'action', 'formaction', 'poster', 'data'])
const SAFE_ADDRESS = /^(https?:\/\/|#)/i

/** Ein Stil, der Skript oder eine fremde Adresse enthält; `url(#…)` verweist ins Dokument. */
const UNSAFE_STYLE = /javascript:|expression\(|url\((?!\s*['"]?#)/i

/** Ist das Attribut gefährlich? Ein Ereignis, eine fremde Adresse oder ein Stil mit Skript. */
function isUnsafeAttribute({ name, value }: Attr): boolean {
  const attribute = name.toLowerCase()
  if (attribute.startsWith('on')) return true
  if (ADDRESS_ATTRIBUTES.has(attribute)) return !SAFE_ADDRESS.test(value.trim())
  return attribute === 'style' && UNSAFE_STYLE.test(value)
}

/** Ein Element, das Skript ausführt, etwas lädt oder ein Eingabefeld ist (erlaubt: Kästchen, nur Anzeige). */
function isUnsafeElement(element: Element): boolean {
  const tag = element.tagName.toLowerCase()
  if (tag === 'input') return !(element.getAttribute('type') === 'checkbox' && element.hasAttribute('disabled'))
  return FORBIDDEN_TAGS.has(tag)
}

/** Alles, was im DOM gefährlich wäre, als lesbare Liste; leer heißt abgesichert. */
function dangersIn(html: string): string[] {
  const template = document.createElement('template')
  template.innerHTML = html
  return [...template.content.querySelectorAll('*')].flatMap((element) => [
    ...(isUnsafeElement(element) ? [`<${element.tagName.toLowerCase()}>`] : []),
    ...[...element.attributes]
      .filter(isUnsafeAttribute)
      .map(({ name, value }) => `${element.tagName}[${name}=${value}]`)
  ])
}

describe('dangersIn', () => {
  it.each(PAYLOADS)('erkennt %s als gefährlich', (payload) => {
    expect(dangersIn(payload)).not.toEqual([])
  })

  it('lässt harmloses HTML stehen', () => {
    expect(
      dangersIn('<p><a href="https://example.org" title="javascript:x">a</a><svg><use href="#m"/></svg></p>')
    ).toEqual([])
  })
})

describe('Markdown aus fremden Dateien (MarkdownView.vue)', () => {
  it.each(PAYLOADS)('zeigt %s im Text nur als Text', async (payload) => {
    const html = await renderMarkdown(`Text ${payload} Text\n\n${payload}\n`)
    expect(dangersIn(html)).toEqual([])
    expect(html).toContain('&lt;')
  })

  it.each([
    '[Link](javascript:alert(1))',
    '[Link](JaVaScRiPt:alert(1))',
    '[Link](  javascript:alert(1))',
    '[Link](java&#x09;script:alert(1))',
    '[Link](vbscript:msgbox(1))',
    '[Link](data:text/html,<script>alert(1)</script>)',
    '<javascript:alert(1)>',
    '[Link][ziel]\n\n[ziel]: javascript:alert(1)',
    '[Link](https://example.org "\\" onmouseover=\\"alert(1)")',
    '![Bild](x" onerror="alert(1))',
    '![<img src=x onerror=alert(1)>](https://example.org/a.png)'
  ])('gibt %s kein gefährliches Ziel', async (source) => {
    expect(dangersIn(await renderMarkdown(source))).toEqual([])
  })

  it.each(PAYLOADS)('maskiert %s in den Eigenschaften der Datei', async (payload) => {
    const yaml = JSON.stringify(payload)
    const source = `---\ntitel: ${yaml}\nlink: javascript:alert(1)\ntags: [${yaml}]\nliste: [${yaml}, javascript:alert(1)]\n---\nText\n`
    expect(dangersIn(await renderMarkdown(source, { frontmatter: true }))).toEqual([])
  })

  it.each(PAYLOADS)('maskiert %s auch in einem Kopf, den die App nicht versteht', async (payload) => {
    const source = `---\n- ${payload}\n  : [\n---\nText\n`
    expect(dangersIn(await renderMarkdown(source, { frontmatter: true }))).toEqual([])
  })

  it.each(PAYLOADS)('maskiert %s in einem Code-Block und seiner Sprache', async (payload) => {
    const html = await renderMarkdown(`\`\`\`html ${payload}\n${payload}\n\`\`\`\n\n\`\`\`\n${payload}\n\`\`\`\n`)
    expect(dangersIn(html)).toEqual([])
  })

  it.each(PAYLOADS)('maskiert %s in einem Mermaid-Diagramm', async (payload) => {
    const label = payload.replaceAll('"', '#quot;')
    const html = await renderMarkdown(
      [
        '```mermaid',
        'flowchart LR',
        `  A["${label}"] --> B["${label}"]`,
        `  A -- "${label}" --> C`,
        '  click A "javascript:alert(1)"',
        '  click B "data:text/html,x"',
        '  style C fill:red,stroke:blue,background:javascript\\:alert',
        '```',
        '',
        '```mermaid',
        'sequenceDiagram',
        `  A->>B: ${payload}`,
        '```'
      ].join('\n')
    )
    // Beide Diagramme sind gezeichnet, nicht als Code stehen geblieben.
    expect(html.match(/<svg /g)).toHaveLength(2)
    expect(dangersIn(html)).toEqual([])
  })

  // Ein `<style>` im SVG gälte für die ganze Seite; `dangersIn` verbietet es.
  it.each([
    ['%%{init: {"themeCSS": ".x{background:url(javascript:alert(1))}"}}%%', 'flowchart LR', '  A --> B'],
    [
      '%%{init: {"themeVariables": {"fontFamily": "x</style><script>alert(1)</script>"}}}%%',
      'flowchart LR',
      '  A --> B'
    ],
    ['flowchart LR', '  A --> B', '  style A fill:url(javascript:alert(1))'],
    ['flowchart LR', '  A --> B', '  classDef x fill:red;}body{display:none', '  class B x']
  ])('lässt kein fremdes CSS aus Mermaid in die Seite: %s', async (...lines) => {
    expect(dangersIn(await renderMarkdown(['```mermaid', ...lines, '```'].join('\n')))).toEqual([])
  })
})

describe('Code aus fremden Dateien (FilePreviewCode.vue, beide Stellen)', () => {
  it.each(['html', 'xml', 'markdown', 'typescript', 'css', undefined])(
    'maskiert jeden gefährlichen Text in der Sprache %s',
    async (language) => {
      const html = await highlightCode(PAYLOADS.join('\n'), language)
      expect(dangersIn(html)).toEqual([])
      expect(html).toContain('script')
    }
  )
})
