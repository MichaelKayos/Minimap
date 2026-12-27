import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import { renderMessageMarkdown } from '@src/renderer/src/preview/markdown-message'

const loaded = vi.hoisted(() => vi.fn())
vi.mock('katex', async (original) => {
  loaded()
  return original()
})

const article = async (source: string) => {
  const node = document.createElement('article')
  node.innerHTML = (await renderMarkdownFile(source, 'de')).html
  return node
}

describe('Offline-Formelsatz', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline'))))
  afterEach(() => {
    expect(fetch).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('lädt KaTeX weder für Geldbeträge noch für maskierte Dollarzeichen, Inline-Code und Codeblöcke', async () => {
    const source = 'Kosten $5 und $10. Auch 3 $ oder 4 $. \\$x\\$\n\n`$x$`\n\n~~~tex\n$$z$$\n~~~'
    const view = await article(source)
    expect(view.querySelector('.katex')).toBeNull()
    expect(view.textContent).toContain('$5 und $10')
    expect(view.textContent).toContain('$x$')
    expect(view.textContent).toContain('$$z$$')
    expect(loaded).not.toHaveBeenCalled()
  })

  it('verbindet Inline- und Blockformeln in Listen und Hinweisen mit Textauszeichnungen', async () => {
    const view = await article('- ==Fläche== $a^2+b^2$\n\n  $$\n  \\frac{a}{b}\n  $$\n\n> [!NOTE]\n> $E=mc^2$')
    expect(view.querySelectorAll('li .katex')).toHaveLength(2)
    expect(view.querySelector('li mark')?.textContent).toBe('Fläche')
    expect(view.querySelector('li .katex-display math')).not.toBeNull()
    expect(view.querySelector('.callout .katex')).not.toBeNull()
    expect(renderMessageMarkdown('$x$', 'de')).not.toContain('katex')
  })
  it('erhält bei Fehlern die maskierte Quelle und stellt die nächste Formel dar', async () => {
    const view = await article('Fehler $\\frac{<img>}$ und $y$\n\n$$\n\\ungültig{x}\n$$')
    expect(view.querySelectorAll('.math-source')).toHaveLength(2)
    expect(view.querySelector('.math-source')?.textContent).toBe('$\\frac{<img>}$')
    expect(view.querySelector('img')).toBeNull()
    expect(view.querySelector('.katex')).not.toBeNull()
  })
  it('verhindert Links, externe Bilder und CSS aus Formeln', async () => {
    const view = await article(
      '$\\href{https://example.org}{B}$\n\n$\\includegraphics{https://example.org/x.png}$\n\n$\\htmlStyle{color:red}{B}$'
    )
    expect(view.querySelector('img,a,iframe,script,style,[src],[href]')).toBeNull()
  })
})
