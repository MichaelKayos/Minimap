import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderMarkdown } from '@src/renderer/src/preview/markdown'

const files = import.meta.glob<string>('/fixtures/markdown/*', { query: '?raw', import: 'default', eager: true })
const read = (file: string): string => files[`/fixtures/markdown/${file}`]!.replaceAll('\r\n', '\n')
const render = (file: string) => renderMarkdown(read(file), { frontmatter: true })

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline')))
})

afterEach(() => {
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
})

describe('Markdown-Galerie ohne Netz', () => {
  it.each([
    ['README.md', ['<h1>', '<h2>', 'href="https://example.org/', 'image-note', 'Messverlauf']],
    [
      'spec.md',
      [
        'class="properties"',
        '<table>',
        'task-list-item-checkbox',
        'disabled="disabled"',
        'class="callout"',
        '<strong>Hinweis</strong>'
      ]
    ],
    ['typography.md', ['<strong>', '<em>', '<s>', '<h6>', '<ol>', '<ul>', 'العربية']],
    ['technical.md', ['class="diagram"', 'style="color:', 'E = mc^2', 'katex-display']],
    ['review-before.md', ['30 Minuten']],
    ['review-after.md', ['15 Minuten', 'Rückfrage']],
    ['edges.md', ['<code>', 'Überlauf', '&lt;script&gt;']]
  ] as const)('zeigt %s mit seinen charakteristischen Inhalten', async (file, markers) => {
    const html = await render(file)
    for (const marker of markers) expect(html).toContain(marker)
    expect(html).not.toMatch(/<script|diagram-error/)
  })

  it('findet die lokale Abbildung und den Verweis darauf', () => {
    expect(read('README.md')).toContain('![Messverlauf](chart.svg)')
    expect(read('chart.svg')).toContain('<svg')
  })

  it('bleibt bei einer leeren Datei leer', async () => {
    expect(await render('empty.md')).toBe('')
  })

  it('erzeugt aus dem Abschnitt genau 1000 Zeilen und skaliert über die Vorschaugrenze', async () => {
    const section = read('section.md')
    const source = section.repeat(100)
    expect(source.match(/\n/g)).toHaveLength(1000)
    expect((await renderMarkdown(source)).match(/<h2>/g)).toHaveLength(100)
    expect(new TextEncoder().encode(section).length * 100000).toBeGreaterThan(20 * 1024 ** 2)
  })
})

describe('Absichtliche Fehler der Markdown-Galerie', () => {
  it('erhält ungültiges YAML als Code und den folgenden Text', async () => {
    const html = await render('invalid-yaml.md')
    expect(html).toMatch(/^<pre/)
    expect(html).not.toContain('class="properties"')
    expect(html).toContain('<p>Messung beendet.</p>')
  })

  it('zeigt Diagrammquelle und Fehlergrund', async () => {
    const html = await render('invalid-diagram.md')
    expect(html).toContain('<pre')
    expect(html).toContain('diagram-error')
    expect(html).not.toContain('<svg')
  })
})
