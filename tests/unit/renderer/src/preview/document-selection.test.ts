import { it, expect } from 'vitest'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import { orderRows } from '@src/renderer/src/preview/table-navigation'
import { reviewMarks } from '@src/renderer/src/preview/review-marks'
import { selectedText, sourceSpans } from '@src/renderer/src/preview/document-selection'

it('trennt eine Auswahl über mehrere formatierte Absätze vom genauen Markdown mit YAML und CRLF', async () => {
  const source = '---\r\ntitle: Titel\r\n---\r\nVor **Fluss** und [Ort](ort.md).\r\n\r\nZweiter *Absatz* danach.'
  const { html, blocks } = await renderMarkdownFile(source, 'de')
  const article = document.createElement('article')
  article.innerHTML = html
  const range = document.createRange()
  range.setStart(article.querySelector('strong')!.firstChild!, 0)
  range.setEnd(article.querySelector('em')!.firstChild!, 6)
  const selection = selectedText(article, range, source, blocks)
  expect(selection).toEqual({
    start: source.indexOf('**'),
    end: source.indexOf(' danach'),
    startLine: 4,
    endLine: 6,
    quote: 'Fluss und Ort.\n\nZweiter Absatz',
    markdown: '**Fluss** und [Ort](ort.md).\r\n\r\nZweiter *Absatz*'
  })
})

it('unterscheidet wiederholte Wörter und lässt Teilwörter innerhalb der Auszeichnung stehen', async () => {
  const source = 'Ort und Ort, dann **Ort**.'
  const { html, blocks } = await renderMarkdownFile(source, 'de')
  const article = document.createElement('article')
  article.innerHTML = html
  const range = document.createRange()
  const word = article.querySelector('strong')!.firstChild!
  range.setStart(word, 1)
  range.setEnd(word, 3)
  expect(selectedText(article, range, source, blocks)).toMatchObject({
    quote: 'rt',
    markdown: 'rt',
    start: source.lastIndexOf('rt')
  })
  range.collapse()
  expect(selectedText(article, range, source, blocks)).toBeUndefined()
})
it('überspringt den Fußnotenknopf, behält aber den Markdown-Verweis in der Quelle', async () => {
  const source = '**Wert**[^1] und *Zeit*\n\n[^1]: Sensor'
  const { html, blocks } = await renderMarkdownFile(source, 'de')
  const article = document.createElement('article')
  article.innerHTML = html
  const range = document.createRange()
  range.setStart(article.querySelector('strong')!.firstChild!, 0)
  range.setEnd(article.querySelector('em')!.firstChild!, 4)
  expect(selectedText(article, range, source, blocks)).toMatchObject({
    quote: 'Wert und Zeit',
    markdown: '**Wert**[^1] und *Zeit*'
  })
})

async function documentOf(source: string) {
  const { html, blocks } = await renderMarkdownFile(source, 'de')
  const article = document.createElement('article')
  article.innerHTML = html
  function select(node: Node, from: number, to: number) {
    const range = document.createRange()
    range.setStart(node, from)
    range.setEnd(node, to)
    const result = selectedText(article, range, source, blocks)!
    expect(result).toBeDefined()
    const marks = reviewMarks(
      sourceSpans(article, source, blocks),
      new Map([['notiz', { kind: 'exact', target: result }]])
    )
    expect(marks[0]?.range.startContainer).toBe(node)
    expect(marks[0]?.range.startOffset).toBe(from)
    expect(marks[0]?.range.endOffset).toBe(to)
    return result
  }
  return { article, select }
}

it('übersetzt Entitäten und maskierte Zeichen in beide Richtungen und trennt gleiche Zitate', async () => {
  const source = '**A &amp; B** und A &#38; B und A & B\\!'
  const { article, select } = await documentOf(source)
  const first = article.querySelector('strong')!.firstChild!
  const rest = article.querySelector('p[data-source-block]')!.lastChild!
  expect(select(first, 0, 5)).toMatchObject({ quote: 'A & B', markdown: '**A &amp; B**', start: 0 })
  expect(select(first, 2, 3)).toMatchObject({ markdown: '&amp;', start: 4, end: 9 })
  expect(select(rest, 5, 10)).toMatchObject({ markdown: 'A &#38; B', start: source.indexOf('A &#') })
  expect(select(rest, 15, 21)).toMatchObject({ markdown: 'A & B\\!', start: source.lastIndexOf('A &') })
})

it('lässt gleich geschriebene Entitäten in Code wörtlich stehen', async () => {
  const { article, select } = await documentOf('`&amp;` und &amp;')
  expect(select(article.querySelector('code')!.firstChild!, 1, 4)).toMatchObject({ markdown: 'amp', start: 2 })
  expect(select(article.querySelector('p[data-source-block]')!.lastChild!, 5, 6)).toMatchObject({
    markdown: '&amp;',
    start: 12
  })
})

it('behält Kopf und einzelne Zellen trotz Sortierung, maskiertem Strich, YAML und CRLF am Originalort', async () => {
  const source = [
    '---',
    'title: Daten',
    '---',
    'Ort | Ort | Wert',
    '---|---|---',
    'Z | A &amp; B | A &amp; B',
    'A | X\\|Y | A &amp; B'
  ].join('\r\n')
  const { article, select } = await documentOf(source)
  const table = article.querySelector('table')!
  const body = table.querySelector('tbody')!
  orderRows(table, Array.from(body.querySelectorAll('tr')), { column: 0, descending: false }, 'de')
  expect(select(table.querySelectorAll('th')[1]!.firstChild!, 0, 3)).toMatchObject({
    start: source.lastIndexOf('Ort'),
    startLine: 4
  })
  expect(select(body.querySelectorAll('td')[1]!.firstChild!, 1, 2)).toMatchObject({ markdown: '\\|', startLine: 7 })
  expect(select(body.querySelectorAll('td')[2]!.firstChild!, 0, 5)).toMatchObject({
    start: source.lastIndexOf('A &'),
    startLine: 7
  })
  expect(select(body.querySelectorAll('td')[5]!.firstChild!, 0, 5)).toMatchObject({
    start: source.indexOf('A &', source.indexOf('A &') + 1),
    startLine: 6
  })
})
