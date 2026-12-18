<script setup lang="ts">
import { computed, ref, shallowRef, watch, nextTick, onBeforeUnmount } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { useClickdummy } from '@clickdummy/kit'
import { labels, library, excerpt, type Page } from './library'
const kit = useClickdummy()
const t = labels[kit.language]
const pages = shallowRef<Page[]>([])
const groupIcons = ['play', 'check', 'list', 'layers'] as const
const current = ref('')
const query = ref('')
const term = computed(() => query.value.trim())
const page = computed(() => pages.value.find((a) => a.id === current.value))
const groups = computed(() => t.groups.map((label, i) => ({ label, items: pages.value.filter((p) => p.group === i) })))
const results = computed(() =>
  pages.value.flatMap((p) => {
    const piece = excerpt(p.text, term.value)
    return piece ? [{ p, piece }] : []
  })
)
const collapsed = ref(new Set<number>())
const sidebar = ref(true)
const outline = ref(false)
const input = ref<HTMLInputElement>()
const article = ref<HTMLElement>()
const scroll = ref<HTMLElement>()
const active = ref(-1)
const marks = shallowRef<HTMLElement[]>([])
const index = ref(0)
const screen = window.matchMedia('(max-width:760px)')
const narrow = () => screen.matches
function resize() {
  sidebar.value = !narrow()
  outline.value = false
}
screen.addEventListener('change', resize)
onBeforeUnmount(() => screen.removeEventListener('change', resize))
library(kit.language, kit.load).then((data) => (pages.value = data))

function open(id: string, search = '') {
  query.value = search
  sidebar.value = !narrow() || !!search
  select(id)
}
function select(id: string) {
  current.value = id
  outline.value = false
  if (narrow() && id) sidebar.value = false
  nextTick(() => {
    if (scroll.value) scroll.value.scrollTop = 0
    if (term.value) jump(0)
    updateSection()
  })
}
defineExpose({
  open,
  focus: () => scroll.value?.focus({ preventScroll: true }),
  toggle: () => (sidebar.value = !sidebar.value)
})
function follow(e: MouseEvent) {
  const link = e.target instanceof Element ? e.target.closest('a') : null
  if (!link?.hash) return
  e.preventDefault()
  select(link.hash.slice(1))
}
function jump(n: number) {
  const list = marks.value
  if (!list.length) return
  list[index.value]?.classList.remove('current-hit')
  index.value = (n + list.length) % list.length
  const hit = list[index.value]!
  hit.classList.add('current-hit')
  hit.scrollIntoView({ block: 'start' })
  updateSection()
}
function headings() {
  return Array.from(article.value?.querySelectorAll('h2,h3,h4,h5,h6') ?? [])
}
function updateSection() {
  const el = scroll.value
  if (!el) return
  const sections = headings()
  const bottom = el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 2
  active.value = bottom
    ? sections.length - 1
    : sections.findLastIndex((h) => h.getBoundingClientRect().top <= el.getBoundingClientRect().top + 28)
}
function toSection(i: number) {
  outline.value = false
  headings()[i]?.scrollIntoView({ block: 'start' })
  updateSection()
}
watch(
  [page, term, article],
  () => {
    const el = article.value
    marks.value = []
    index.value = 0
    if (!el || !page.value) return
    const previous = scroll.value?.scrollTop ?? 0
    el.innerHTML = page.value.html
    if (term.value) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      const nodes: Node[] = []
      while (walker.nextNode()) nodes.push(walker.currentNode)
      for (const node of nodes) {
        const value = node.textContent ?? ''
        let at = 0
        const fragment = document.createDocumentFragment()
        while (at < value.length) {
          const offset = value.toLowerCase().indexOf(term.value.toLowerCase(), at)
          if (offset < 0) break
          const mark = document.createElement('mark')
          mark.textContent = value.slice(offset, offset + term.value.length)
          fragment.append(value.slice(at, offset), mark)
          at = offset + term.value.length
        }
        if (at) {
          fragment.append(value.slice(at))
          node.parentNode?.replaceChild(fragment, node)
        }
      }
      marks.value = Array.from(el.querySelectorAll('mark'))
      jump(0)
    } else if (scroll.value) scroll.value.scrollTop = previous
    updateSection()
  },
  { flush: 'post' }
)
function searchKey(e: KeyboardEvent) {
  if (e.key === 'Escape') query.value = ''
  if (e.key === 'Enter') {
    if (marks.value.length) jump(index.value + (e.shiftKey ? -1 : 1))
    else if (results.value[0]) select(results.value[0].p.id)
  }
}
</script>
<template>
  <div
    class="manual"
    @keydown.esc="
      outline = false;
      if (narrow()) sidebar = false
    "
  >
    <button v-if="sidebar" class="dismiss" :aria-label="t.home" @click="sidebar = false"></button>
    <aside v-show="sidebar" class="catalog">
      <button class="home" @click="open('')">{{ t.name }}</button>
      <label class="lookup"
        ><AppIcon name="search" /><input
          ref="input"
          v-model="query"
          :placeholder="t.search"
          :aria-label="t.search"
          @keydown="searchKey" />
        <button
          v-if="query"
          :aria-label="t.clear"
          @click="
            query = '';
            input?.focus()
          "
        >
          <AppIcon name="close" /></button
      ></label>
      <nav v-if="term" class="results">
        <p aria-live="polite">{{ results.length ? t.results + ' (' + results.length + ')' : t.empty }}</p>
        <button
          v-for="{ p, piece } in results"
          :key="p.id"
          :aria-current="p.id === current ? 'page' : undefined"
          @click="select(p.id)"
        >
          <small>{{ t.groups[p.group] }}</small><strong>{{ p.title }}</strong>
          <span>{{ piece.before }}<mark>{{ piece.hit }}</mark>{{ piece.after }}</span>
        </button>
      </nav>
      <nav v-else>
        <template v-for="({ label, items }, i) in groups" :key="label">
          <button
            class="category"
            :aria-expanded="!collapsed.has(i)"
            @click="collapsed.has(i) ? collapsed.delete(i) : collapsed.add(i)"
          >
            <AppIcon :name="collapsed.has(i) ? 'right' : 'down'" />{{ label }}
          </button>
          <template v-if="!collapsed.has(i)">
            <button
              v-for="p in items"
              :key="p.id"
              class="entry"
              :aria-current="p.id === current ? 'page' : undefined"
              @click="select(p.id)"
            >
              {{ p.title }}<small v-if="p.fallback"> EN</small>
            </button>
          </template>
        </template>
      </nav>
    </aside>
    <section class="reading">
      <header>
        <button @click="sidebar = !sidebar" :aria-label="t.search" :title="t.search">
          <AppIcon :name="sidebar ? 'panel' : 'search'" />
        </button>
        <template v-if="page"
          ><button @click="open('')">{{ t.name }}</button><AppIcon name="right" />{{ t.groups[page.group] }}</template
        ><template v-else>{{ t.home }}</template>
        <span class="spacer" />
        <template v-if="term && page">
          <span aria-live="polite">{{ marks.length ? index + 1 : 0 }} / {{ marks.length }}</span>
          <button :title="t.prev" :aria-label="t.prev" :disabled="!marks.length" @click="jump(index - 1)">
            <AppIcon class="up" name="down" />
          </button>
          <button :title="t.next" :aria-label="t.next" :disabled="!marks.length" @click="jump(index + 1)">
            <AppIcon name="down" />
          </button>
        </template>
        <button v-if="page" class="outline-toggle" :aria-label="t.toc" @click="outline = !outline">
          <AppIcon name="list" />
        </button>
      </header>
      <div ref="scroll" tabindex="-1" class="paper" @scroll.passive="updateSection">
        <template v-if="page">
          <p v-if="page.fallback" class="fallback">{{ t.fallback }}</p>
          <article
            ref="article"
            class="markdown-view"
            data-profile="file"
            :lang="page.fallback ? 'en' : kit.language"
            @click="follow"
          ></article>
        </template>
        <div v-else class="start">
          <h1>{{ t.name }}</h1>
          <section v-for="({ label, items }, i) in groups" :key="label">
            <AppIcon :name="groupIcons[i]!" />
            <div>
              <h2>{{ label }}</h2>
              <p>{{ t.questions[i] }}</p>
            </div>
            <div class="links">
              <button v-for="p in items" :key="p.id" @click="select(p.id)">
                {{ p.title }}<small v-if="p.fallback">EN</small><AppIcon name="right" />
              </button>
            </div>
          </section>
        </div>
      </div>
      <nav v-if="page" class="outline" :class="{ revealed: outline }">
        <strong>{{ t.toc }}</strong>
        <button
          v-for="(h, i) in page.headings"
          :key="i"
          :style="{ paddingLeft: 8 + h.depth * 14 + 'px' }"
          :aria-current="active === i ? 'location' : undefined"
          @click="toSection(i)"
        >
          {{ h.text }}
        </button>
      </nav>
    </section>
  </div>
</template>
<style scoped src="@src/renderer/src/components/preview/markdown-reader.css"></style>
<style scoped src="./manual.css"></style>
