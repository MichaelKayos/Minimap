import { describe, expect, it } from 'vitest'
import { renderMarkdownFile, renderMarkdown } from '@src/renderer/src/preview/markdown'
import empty from '@fixtures/markdown/empty.md?raw'
import section from '@fixtures/markdown/section.md?raw'
import spec from '@fixtures/markdown/spec.md?raw'
import invalid from '@fixtures/markdown/invalid-yaml.md?raw'

async function article(source: string, language: 'de' | 'en' = 'de') {
  const view = document.createElement('article')
  view.innerHTML = (await renderMarkdownFile(source, language)).html
  return view
}

describe('Titel und Eigenschaften in der Dateigalerie', () => {
  it('zeigt den Titel einmal, erhält Tags und Wahrheitswert und bewahrt das Original im zugeklappten YAML', async () => {
    const view = await article(spec)
    expect(view.firstElementChild?.matches('h1[data-document-title]')).toBe(true)
    expect(view.querySelector('.property-list')?.textContent).not.toContain('Messregeln')
    expect(view.querySelector('.property-pill.tag')?.textContent).toBe('Station')
    expect(view.querySelector('input:disabled:checked')).not.toBeNull()
    const raw = view.querySelector('details.raw-yaml')
    expect(raw?.hasAttribute('open')).toBe(false)
    expect(raw?.querySelector('pre')?.textContent).toContain('title: Messregeln')
    expect(view.querySelector('textarea, [contenteditable], input:not(:disabled)')).toBeNull()
  })

  it('erfindet weder für eine leere Datei noch für einen Abschnitt einen Titel', async () => {
    const blank = await article(empty)
    expect(blank.textContent).toContain('Diese Datei ist leer')
    expect(blank.querySelector('h1, .reading-stats')).toBeNull()
    const body = await article(section)
    expect(body.querySelector('h1')).toBeNull()
    expect(body.querySelector('h2')?.textContent).toContain('Protokoll')
  })

  it('macht unbekanntes YAML sofort lesbar und erklärt den Grund', async () => {
    const view = await article(invalid)
    expect(view.querySelector('.yaml-notice')?.textContent).toContain('YAML')
    expect(view.querySelector('details.raw-yaml[open] pre')?.textContent).toContain('tags: [Pegel, Wasser')
    expect(view.textContent).toContain('Messung beendet.')
  })

  it('erkennt nur die erste H1 im Dokument, auch mit Formatierung, und behält abweichende Werte', async () => {
    const view = await article(
      '---\ntitle: Am Fluss\ntitel: Später\n---\n> # Nicht der Titel\n\n# Am **Fluss**\n\n# Später'
    )
    expect(view.querySelectorAll('[data-document-title]')).toHaveLength(1)
    expect(view.querySelector('[data-document-title]')?.textContent).toBe('Am Fluss')
    expect(view.querySelector('.property-list')?.textContent).toBe('titelSpäter')
  })

  it('kennzeichnet Status, Datum und Links, maskiert den Rohtext und lässt das Ticketprofil unverändert', async () => {
    const source = '---\nstatus: <img src=x>\ndatum: 2026-01-02\nurl: https://example.org\n---\n# Äpfel'
    const view = await article(source, 'en')
    expect(view.querySelector('[data-kind=status] .property-value')?.textContent).toBe('<img src=x>')
    expect(view.querySelector('[data-kind=date]')?.textContent).toContain('2026-01-02')
    expect(view.querySelector('[data-kind=link] a')?.getAttribute('href')).toBe('https://example.org')
    expect(view.querySelector('img')).toBeNull()
    expect(view.querySelector('.reading-stats')?.textContent).toBe('1 word · 1 min read')
    expect(view.querySelector('.raw-yaml summary')?.textContent).toBe('Raw YAML')
    expect(await renderMarkdown(source, { frontmatter: true })).not.toMatch(
      /raw-yaml|reading-stats|data-document-title/
    )
  })

  it('zählt Wörter in der Prosa ohne YAML, Linkziele oder Codeblöcke', async () => {
    const view = await article(
      '---\nkey: Wert\n---\n# Maß\n\n' + '[grün](https://example.org) '.repeat(200) + '\n\n~~~\nmehr Code\n~~~'
    )
    expect(view.querySelector('.reading-stats')?.textContent).toBe('201 Wörter · 2 Min. Lesezeit')
  })
})
