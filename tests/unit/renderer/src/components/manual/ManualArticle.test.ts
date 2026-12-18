import { expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import ManualArticle from '@src/renderer/src/components/manual/ManualArticle.vue'
import ManualReader from '@src/renderer/src/components/manual/ManualReader.vue'
import { useManualStore } from '@src/renderer/src/stores/manual'
import { renderManualPage } from '@src/renderer/src/manual/render'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'

it('liest die mitgelieferten Artikel und folgt Verweisen über die englische Ersatzfassung', async () => {
  const { wrapper } = mountWithApp(ManualReader)
  const manual = useManualStore()
  manual.select('first')
  await vi.waitFor(() => expect(wrapper.find('article pre code').exists()).toBe(true), { timeout: 15000 })
  expect(wrapper.findAll('article h1')).toHaveLength(1)
  expect(wrapper.get('article h2').attributes('data-source-block')).toBeDefined()
  expect(wrapper.get('article ol strong').text()).toBe('Neues Ticket')
  expect(wrapper.get('article .callout').text()).toContain('Tipp')
  const shot = wrapper.get('article img')
  expect(shot.attributes('alt')).toContain('Nordlicht')
  expect(shot.attributes('src')).toContain('backlog.png')
  const paper = wrapper.get('.paper').element
  paper.scrollTop = 100
  await wrapper.get('a[data-article="move"]').trigger('click')
  await vi.waitFor(() => expect(wrapper.find('a[data-article="review"]').exists()).toBe(true))
  expect(paper.scrollTop).toBe(0)
  expect(wrapper.get('article img').attributes('src')).toContain('move.gif')
  await wrapper.get('a[data-article="review"]').trigger('click')
  await vi.waitFor(() => expect(wrapper.find('article[lang=en] h1 + .fallback').exists()).toBe(true))
  expect(manual.current).toBe('review')
  expect(wrapper.get('.entry[aria-current]').text()).toContain(wrapper.get('article h1').text())
  manual.select('fields')
  await vi.waitFor(() => expect(wrapper.find('article table').exists()).toBe(true))
  expect(wrapper.get('article p code').text()).toContain('.scratch')
})

it('lässt fremde Bilder, HTML und nicht im Manifest enthaltene Dateiziele inaktiv', async () => {
  const markdown = '# Test\n\n![Bild](https://example.org/a.png) <img src="local.png"> [Datei](toString)'
  const root = await renderManualPage({
    markdown,
    id: 'test',
    title: 'Test',
    type: 'reference',
    language: 'de',
    links: {},
    images: {},
    fallback: false
  })
  expect(root.querySelector('img,a[href]')).toBeNull()
  expect(root.textContent).toContain('<img src="local.png">')
  const normal = await renderMarkdownFile('![Bild](../images/move.gif) [Link](first.md)', 'de')
  expect(normal.html).toContain('data-image-source="../images/move.gif"')
  expect(normal.html).not.toContain('href=')
})

it('setzt den Sprachhinweis am Dokumenttitel und nicht in eine zitierte Überschrift', async () => {
  const { wrapper } = mountWithApp(ManualArticle, {
    props: {
      page: {
        id: 'test',
        title: 'Start',
        markdown: '> # Quote\n\n# **Start**',
        language: 'en',
        type: 'reference',
        links: {},
        images: {},
        fallback: true
      }
    }
  })
  await vi.waitFor(() => expect(wrapper.find('h1[data-document-title] + .fallback').exists()).toBe(true))
  expect(wrapper.find('blockquote .fallback').exists()).toBe(false)
})
