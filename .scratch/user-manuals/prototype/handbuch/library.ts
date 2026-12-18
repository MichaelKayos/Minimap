import { renderMarkdown } from '@src/renderer/src/preview/markdown'
import type { Language } from '@src/shared/i18n'
import manifest from './user-manuals-manifest.json'
import screenshot from './backlog.png?inline'
import animation from './move.gif?inline'

const files = import.meta.glob<string>('./articles/*.md', { eager: true, query: '?raw', import: 'default' })
const images = new Map([
  ['../backlog.png', screenshot],
  ['../move.gif', animation]
])
export const types = ['tutorial', 'how-to', 'reference', 'explanation']
export const labels = {
  de: {
    name: 'Handbuch',
    search: 'Handbuch durchsuchen',
    groups: ['Tutorials', 'Anleitungen', 'Referenz', 'Erklärungen'],
    questions: [
      'Wie fange ich an?',
      'Wie erledige ich eine Aufgabe?',
      'Was kann ich nachschlagen?',
      'Wie funktioniert das Board?'
    ],
    toc: 'Auf dieser Seite',
    fallback: 'Dieser Artikel ist derzeit nur auf Englisch verfügbar.',
    prev: 'Vorheriger Treffer',
    next: 'Nächster Treffer',
    empty: 'Keine Treffer',
    clear: 'Suche leeren',
    help: {
      sessions: 'Hilfe zum Sessionstatus',
      first: 'Hilfe zum Feature Backlog',
      move: 'Hilfe zum Verschieben von Tickets'
    },
    results: 'Artikel',
    home: 'Übersicht'
  },
  en: {
    name: 'User manual',
    search: 'Search manual',
    groups: ['Tutorials', 'How-to guides', 'Reference', 'Explanation'],
    questions: [
      'How do I get started?',
      'How do I complete a task?',
      'What can I look up?',
      'How does the board work?'
    ],
    toc: 'On this page',
    fallback: 'This article is only available in English.',
    prev: 'Previous match',
    next: 'Next match',
    empty: 'No results',
    clear: 'Clear search',
    help: { sessions: 'Session status help', first: 'Feature backlog help', move: 'Help moving tickets' },
    results: 'Articles',
    home: 'Overview'
  }
}
export async function library(language: Language, load: boolean) {
  const pages = await Promise.all(
    manifest.articles.map(async (entry) => {
      const local = entry.files[language]
      const source = files['./' + (local ?? entry.files.en)]!
      const root = document.createElement('article')
      root.innerHTML = await renderMarkdown(source, { language })
      for (const link of root.querySelectorAll<HTMLAnchorElement>('a[title]')) {
        const target = manifest.articles.find((a) => Object.values(a.files).includes('articles/' + link.title))
        if (target) link.href = '#' + target.id
      }
      for (const placeholder of root.querySelectorAll<HTMLElement>('[data-image-source]')) {
        const src = images.get(placeholder.dataset['imageSource'] ?? '')
        if (!src) continue
        const image = new Image()
        image.src = src
        image.alt = placeholder.dataset['alt'] ?? ''
        image.width = src === screenshot ? 984 : 740
        image.height = src === screenshot ? 355 : 375
        placeholder.replaceWith(image)
      }
      const title = root.querySelector('h1')!.textContent
      const headings = Array.from(root.querySelectorAll('h2,h3,h4,h5,h6'), (h) => ({
        text: h.textContent,
        depth: Number(h.tagName[1]) - 2
      }))
      return {
        id: entry.id,
        group: types.indexOf(entry.type),
        fallback: !local,
        title,
        headings,
        html: root.innerHTML,
        text: root.textContent
      }
    })
  )
  if (load) {
    const page = pages[1]!
    for (let i = 2; i <= 12; i++) {
      const title = page.title + ' · ' + i
      pages.push({
        ...page,
        id: 'extra' + i,
        title,
        text: page.text.replace(page.title, title),
        html: page.html.replace(page.title, title)
      })
    }
  }
  return pages
}
export type Page = Awaited<ReturnType<typeof library>>[number]

export function excerpt(text: string, query: string) {
  const start = text.toLowerCase().indexOf(query.toLowerCase())
  if (start < 0) return
  const end = start + query.length
  return {
    before: (start > 32 ? '…' : '') + text.slice(Math.max(start - 32, 0), start),
    hit: text.slice(start, end),
    after: text.slice(end, end + 54) + (end + 54 < text.length ? '…' : '')
  }
}
