import { renderMarkdownFile } from '../preview/markdown'
import type { ManualPage } from './catalog'

/** Nur die beim Build aufgelösten Ziele dürfen im Handbuch aktiv werden. */
function resolveImages(root: HTMLElement, images: ManualPage['images']) {
  for (const note of root.querySelectorAll<HTMLElement>('[data-image-source]')) {
    const name = note.dataset['imageSource']
    if (!name || !Object.hasOwn(images, name)) continue
    const image = document.createElement('img')
    image.alt = note.dataset['alt'] ?? ''
    image.src = images[name]!
    note.replaceWith(image)
  }
}

/** Gemeinsame Lesefassung für Anzeige und Suche, ohne Zugriff auf die Projektumgebung. */
export async function renderManualPage(page: ManualPage): Promise<HTMLElement> {
  const root = document.createElement('article')
  const { html } = await renderMarkdownFile(page.markdown, page.language)
  root.innerHTML = html
  resolveImages(root, page.images)
  for (const link of root.querySelectorAll<HTMLAnchorElement>('a[title]')) {
    if (!Object.hasOwn(page.links, link.title)) continue
    const id = page.links[link.title]!
    link.dataset['article'] = id
    link.setAttribute('href', '#' + encodeURIComponent(id))
    link.removeAttribute('title')
  }
  return root
}
