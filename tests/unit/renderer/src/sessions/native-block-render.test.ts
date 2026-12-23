import blocks from '@fixtures/native-agent-sessions/blocks.json'
import { describe, expect, it } from 'vitest'
import { renderMarkdown } from '@src/renderer/src/preview/markdown'
import { blockSources, inertHtml } from '@src/renderer/src/sessions/native-block-view'
import { readNativeBlock } from '@src/shared/sessions/native-blocks'
import type { NativeRow } from '@src/renderer/src/sessions/native-timeline'

// Derselbe Weg wie im Arbeits-Thread: Quelltext des Blocks, geprüfte Dokumentdarstellung, inaktive Links.
async function drawn(raw: object) {
  const block = readNativeBlock(raw)
  if ('reason' in block) throw new Error('ungültiger Block')
  const row: NativeRow = { id: 'b', kind: 'block', sessionId: 's', runId: 'r', block }
  const [[, source] = ['', '']] = blockSources([row])
  return inertHtml(await renderMarkdown(source, { language: 'de' }))
}
const activeLink = / (?:xlink:)?href="(?!#)/

describe('Inhaltsblöcke über die echte Darstellung', { timeout: 30_000 }, () => {
  it('färbt Code ein', async () => {
    const html = await drawn(blocks.code)
    expect(html).toContain('shiki')
    expect(html).toContain('console')
  })

  it('setzt eine Formel mit KaTeX und zeigt eine kaputte als Quelltext', async () => {
    expect(await drawn(blocks.math)).toContain('class="katex')
    const broken = await drawn({ ...blocks.math, tex: '\\frac{' })
    expect(broken).toContain('math-source')
    expect(broken).not.toContain('class="katex')
  })

  it('zeichnet ein Diagramm ohne aktive Links und nennt bei Fehlern den Grund', async () => {
    const html = await drawn({ ...blocks.diagram, source: 'flowchart LR\n  A --> B\n  click A "https://x.test"\n' })
    expect(html).toContain('<svg')
    expect(html).not.toMatch(activeLink)
    expect(await drawn({ ...blocks.diagram, source: 'flowchart LR\n  A --> \n' })).toContain('diagram-error')
  })

  // native-agent-sessions/48: Eine Agentenausgabe kann keine Freigabe nachbauen; Freigaben bleiben im App-Rahmen.
  it('zeichnet eine nachgebaute Freigabe im Markdown ohne Bedienelemente', async () => {
    const text =
      '**Testlauf erlauben?**\n\n<form><input name="x"><button onclick="go()">Einmal erlauben</button></form>\n'
    const html = await drawn({ ...blocks.markdown, text })
    expect(html).not.toMatch(/<(?:button|form|input)\b/)
    expect(html).not.toMatch(/<[^>]*\bonclick=/)
    expect(html).toContain('Einmal erlauben')
  })

  it('lässt Links und Bilder im Markdown inaktiv', async () => {
    const html = await drawn(blocks.markdown)
    expect(html).not.toMatch(activeLink)
    expect(html).toContain('data-href="https://example.com"')
    expect(html).not.toContain('data-image-source')
  })
})
