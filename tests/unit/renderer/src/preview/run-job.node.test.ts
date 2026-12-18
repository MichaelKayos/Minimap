import { describe, expect, it } from 'vitest'
import { runJob } from '@src/renderer/src/preview/run-job'

describe('runJob', () => {
  it('stellt mehrere Markdown-Texte dar, jedes Ergebnis an seiner Stelle', async () => {
    const { htmls } = await runJob({
      kind: 'markdowns',
      profile: 'chat',
      uiLanguage: 'de',
      texts: ['# Eins', '- zwei', '[drei](https://example.org/drei)']
    })
    expect(htmls).toHaveLength(3)
    expect(htmls![0]).toContain('<h1>Eins</h1>')
    expect(htmls![1]).toContain('<li>zwei</li>')
    expect(htmls![2]).toContain('href="https://example.org/drei"')
  })

  it('hält sich auch dabei an die Regeln für fremden Inhalt', async () => {
    const { htmls } = await runJob({
      kind: 'markdowns',
      profile: 'chat',
      uiLanguage: 'de',
      texts: ['<script>alert(1)</script>', '[Datei](README.md) ![Bild](https://example.org/a.png)']
    })
    expect(htmls![0]).toContain('&lt;script&gt;')
    expect(htmls![1]).not.toMatch(/href=|<img/)
  })

  it('stellt einen einzelnen Text dar wie bisher', async () => {
    expect((await runJob({ kind: 'markdown', profile: 'file', text: '**fett**', uiLanguage: 'de' })).html).toContain(
      '<strong>fett</strong>'
    )
  })

  it('gibt die Sprache der Oberfläche an die Darstellung weiter', async () => {
    const { htmls } = await runJob({ kind: 'markdowns', profile: 'chat', uiLanguage: 'en', texts: ['![a](b.png)'] })
    expect(htmls![0]).toContain('Image: a')
    const { html } = await runJob({ kind: 'markdown', profile: 'file', uiLanguage: 'en', text: '---\na:\n---\n' })
    expect(html).toContain('<summary>Properties</summary>')
  })
})
