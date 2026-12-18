<script setup lang="ts">
import { useTemplateRef, watch } from 'vue'
import type { ManualPage } from '../../manual/catalog'
import { renderManualPage } from '../../manual/render'
import { api } from '../../app/api'
import { currentLanguage, useMessages } from '../../composables/use-i18n'

const props = defineProps<{ page: ManualPage }>()
const emit = defineEmits<{ select: [id: string]; ready: [article: HTMLElement] }>()
const t = useMessages()
const article = useTemplateRef('article')

watch(
  [article, () => props.page],
  async ([root, page], _, cleanup) => {
    if (!root) return
    // Bis die Lesefassung vorliegt, steht bereits der Titel der neuen Seite fest.
    const title = document.createElement('h1')
    title.textContent = page.title
    root.replaceChildren(title)
    const notice = document.createElement('p')
    if (page.fallback) {
      notice.className = 'fallback'
      notice.setAttribute('data-search-ignore', '')
      notice.lang = currentLanguage()
      notice.textContent = t.value.manual.fallback
      root.append(notice)
    }
    let stale = false
    cleanup(() => {
      stale = true
    })
    const body = await renderManualPage(page)
    if (stale) return
    if (page.fallback) body.querySelector('h1[data-document-title]')?.after(notice)
    root.replaceChildren(...body.childNodes)
    emit('ready', root)
  },
  { flush: 'post' }
)

function follow(event: MouseEvent) {
  const link = event.target instanceof Element ? event.target.closest('a') : null
  if (!link) return
  event.preventDefault()
  if (event.type !== 'click') return
  const id = link.dataset['article']
  if (id) emit('select', id)
  else if (/^https?:$/i.test(link.protocol)) api.app.openExternal({ url: link.href })
}
</script>
<template>
  <article
    ref="article"
    class="markdown-view"
    data-profile="file"
    :lang="page.language"
    @click="follow"
    @auxclick="follow"
  ></article>
</template>
<style scoped src="../preview/markdown-reader.css"></style>
<style scoped>
.markdown-view[data-profile='file'] {
  max-width: 780px;
  margin: auto;
  --reader-leading: 1.65;
}
.markdown-view :deep(.fallback) {
  color: var(--muted);
  font-size: var(--text-m);
}
.markdown-view :deep(img) {
  display: block;
  height: auto;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
.markdown-view :deep(pre) {
  overflow-x: auto;
  padding: 12px;
  background: var(--inset);
  border-radius: var(--radius-m);
}
</style>
