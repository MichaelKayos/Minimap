import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import ManualReader from '@src/renderer/src/components/manual/ManualReader.vue'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import { manualHits } from '@src/renderer/src/manual/search'

vi.mock('@src/renderer/src/manual/bundle', () => ({
  loadManual: async () => [
    {
      id: 'first',
      type: 'tutorial',
      files: {
        en: {
          title: 'Anfang',
          markdown: '# Anfang\n\n## Start\n\nTriage **Test**\n\n## Prüfkriterium\n\n[Test](ziel.md)',
          links: { 'ziel.md': 'second' },
          images: {}
        }
      }
    },
    {
      id: 'second',
      type: 'reference',
      files: { en: { title: 'Ziel', markdown: '# Ziel\n\n## Triage', links: {}, images: {} } }
    }
  ]
}))

beforeAll(async () => {
  await renderMarkdownFile('# Titel', 'de')
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function setup() {
  const { wrapper } = mountWithApp(ManualReader)
  await vi.waitFor(() => expect(wrapper.find('.entry').exists()).toBe(true))
  await wrapper.get('.entry').trigger('click')
  await vi.waitFor(() => expect(wrapper.find('.outline button').exists()).toBe(true))
  return { reader: wrapper, input: wrapper.get('input'), paper: wrapper.get('.paper').element }
}

it('markiert alle Treffer, läuft in beide Richtungen um und entfernt nur eigene Markierungen', async () => {
  const { reader, input, paper } = await setup()
  class Marks extends Set<Range> {
    priority = 0
    constructor(...ranges: Range[]) {
      super(ranges)
    }
  }
  const highlights = new Map([['document-current', new Marks()]])
  vi.stubGlobal('Highlight', Marks)
  vi.stubGlobal('CSS', { highlights })
  await input.setValue('test')
  const count = () => reader.get('.manual-matches [role="status"]').text()
  expect(count()).toBe('1 von 2')
  expect(highlights.get('manual-matches')?.size).toBe(2)
  expect(highlights.get('manual-current')?.priority).toBe(1)
  await input.trigger('keydown', { key: 'Enter', shiftKey: true })
  expect(count()).toBe('2 von 2')
  const selected = Array.from(highlights.get('manual-current')!)[0]!
  expect(selected.startContainer.parentElement).toBe(reader.get('article a').element)
  await input.trigger('keydown', { key: 'Enter' })
  expect(count()).toBe('1 von 2')
  await reader.get('[aria-label="Vorheriger Treffer"]').trigger('click')
  expect(count()).toBe('2 von 2')
  await reader.get('[aria-label="Nächster Treffer"]').trigger('click')
  expect(count()).toBe('1 von 2')
  expect(reader.get('article strong').text()).toBe('Test')
  paper.scrollTop = 70
  await input.setValue('')
  expect(paper.scrollTop).toBe(70)
  expect([...highlights.keys()]).toEqual(['document-current'])
  expect(reader.find('.manual-matches').exists()).toBe(false)
})

it('zeigt zur Fundstelle den richtigen Abschnitt und bei einem Artikelwechsel keine alten Treffer', async () => {
  const { reader, input, paper } = await setup()
  const headings = reader.findAll('article h2')
  headings.forEach((h, i) =>
    vi
      .spyOn(h.element, 'getBoundingClientRect')
      .mockImplementation(() => new DOMRect(0, (i + 1) * 100 - paper.scrollTop, 20, 20))
  )
  vi.spyOn(Range.prototype, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, 200 - paper.scrollTop, 20, 20)
  )
  await input.setValue('Prüfkriterium')
  await vi.waitFor(() => expect(reader.find('.results mark').exists()).toBe(true))
  expect(reader.get('.outline [aria-current]').text()).toBe(reader.get('.results mark').text())
  expect(paper.scrollTop).toBe(182)
  await reader.get('article a').trigger('click')
  await vi.waitFor(() => expect(reader.find('.manual-matches button:disabled').exists()).toBe(true))
  expect(reader.findAll('.manual-matches button:disabled')).toHaveLength(2)
  expect(reader.get('.manual-matches [role="status"]').text()).toBe('0 von 0')
  expect(reader.get('.results mark').text()).toBe('Prüfkriterium')
})

it('zählt im Handbuch auch Treffer jenseits der Vorschaugrenze', () => {
  const article = document.createElement('article')
  article.textContent = 'a'.repeat(2001)
  expect(manualHits(article, 'a')).toHaveLength(2001)
})

it('öffnet Artikellinks oben, aber springt aus der Trefferliste und bei neuer Suche zur Fundstelle', async () => {
  const { reader, input, paper } = await setup()
  vi.spyOn(Range.prototype, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, 200 - paper.scrollTop, 20, 20)
  )
  await input.setValue('Triage')
  await vi.waitFor(() => expect(reader.findAll('.results button')).toHaveLength(2))
  expect(paper.scrollTop).toBe(182)
  await reader.get('article a').trigger('click')
  await vi.waitFor(() => expect(reader.get('article h2').text()).toBe('Triage'))
  expect(reader.get('.manual-matches [role="status"]').text()).toBe('1 von 1')
  expect(paper.scrollTop).toBe(0)
  await input.trigger('keydown', { key: 'Enter' })
  expect(paper.scrollTop).toBe(182)
  paper.scrollTop = 0
  await reader.get('.results button[aria-current]').trigger('click')
  await vi.waitFor(() => expect(paper.scrollTop).toBe(182))
  paper.scrollTop = 0
  await input.setValue('')
  await input.setValue('Triage')
  expect(paper.scrollTop).toBe(182)
})
it('behält Escape beim Leeren der Suche und im Artikel im Handbuch', async () => {
  const { reader, input } = await setup()
  const outside = vi.fn()
  reader.element.parentElement!.addEventListener('keydown', outside)
  await input.setValue('Triage')
  await input.trigger('keydown', { key: 'Escape' })
  expect(input.element.value).toBe('')
  await reader.get('.paper').trigger('keydown', { key: 'Escape' })
  expect(outside).not.toHaveBeenCalled()
})
