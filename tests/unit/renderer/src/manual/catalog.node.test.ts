import { expect, it } from 'vitest'
import type { ManualArticle, ManualFile } from '@src/renderer/src/manual/bundle'
import { selectCatalog } from '@src/renderer/src/manual/catalog'

function file(title: string, links: Record<string, string> = {}): ManualFile {
  return { title, markdown: '# ' + title + '\n\n## ' + title, links, images: { 'bild.png': title + '.png' } }
}

const articles: ManualArticle[] = [
  { id: 'move', type: 'how-to', files: { en: file('Move'), de: file('Verschieben') } },
  { id: 'fields', type: 'reference', files: { en: file('Fields'), de: file('Felder') } },
  { id: 'review', type: 'how-to', files: { en: file('Review', { 'move.en.md': 'move' }) } }
]

it('wählt pro Artikel eine Fassung und behält die Reihenfolge der Anleitungen bei', () => {
  const { pages } = selectCatalog(articles, 'de')
  expect(pages.map((page) => page.title)).toEqual(['Verschieben', 'Felder', 'Review'])
  expect(pages.filter((page) => page.type === 'how-to').map((page) => page.id)).toEqual(['move', 'review'])
  expect(pages[2]).toMatchObject({ language: 'en', fallback: true })
})

it('wechselt mit derselben Artikel-ID Titel, Abschnittstext und Bilder gemeinsam', () => {
  const german = selectCatalog(articles, 'de')
  const english = selectCatalog(articles, 'en')
  const selected = german.byId.get('fields')!
  expect(selected).toEqual({ id: 'fields', type: 'reference', language: 'de', fallback: false, ...file('Felder') })
  expect(english.byId.get(selected.id)).toEqual({
    id: 'fields',
    type: 'reference',
    language: 'en',
    fallback: false,
    ...file('Fields')
  })
  expect(english.pages.map((page) => page.title)).toEqual(['Move', 'Fields', 'Review'])
  expect(english.pages.every((page) => !page.fallback)).toBe(true)
})

it('öffnet aus der englischen Ersatzfassung über einen englischen Dateilink die deutsche Zielseite', () => {
  const { byId } = selectCatalog(articles, 'de')
  const target = byId.get('review')!.links['move.en.md']!
  expect(byId.get(target)?.title).toBe('Verschieben')
})
