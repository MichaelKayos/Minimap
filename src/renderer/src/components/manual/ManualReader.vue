<script setup lang="ts">
import { watch, computed, ref, shallowRef, useTemplateRef, onMounted, onBeforeUnmount, nextTick } from 'vue'
import AppIcon from '../ui/AppIcon.vue'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { loadManual, type ManualArticle as Source } from '../../manual/bundle'
import { selectCatalog } from '../../manual/catalog'
import { useManualStore } from '../../stores/manual'
import ManualOverview from './ManualOverview.vue'
import ManualOutline from './ManualOutline.vue'
import ManualSidebar from './ManualSidebar.vue'
import ManualMatches from './ManualMatches.vue'
import ManualArticle from './ManualArticle.vue'

const t = useMessages()
const manual = useManualStore()
const types = ['tutorial', 'how-to', 'reference', 'explanation'] as const
const sources = shallowRef<Source[]>([])
const catalog = computed(() => selectCatalog(sources.value, currentLanguage()))
const page = computed(() => (manual.current ? catalog.value.byId.get(manual.current) : undefined))
const groups = computed(() =>
  types.map((type) => ({ type, items: catalog.value.pages.filter((item) => item.type === type) }))
)
const query = ref('')
const term = computed(() => query.value.trim())
// Bei einem Artikellink bleibt die Suche aktiv, aber der Artikel öffnet sich am Anfang.
const jumpOnOpen = ref(true)
watch(term, () => {
  jumpOnOpen.value = true
})
const sidebar = ref(true)
const narrow = ref(false)
const scroll = useTemplateRef('scroll')
const article = shallowRef<HTMLElement>()
const outline = useTemplateRef('outline')
watch(page, () => {
  article.value = undefined
})
const matches = useTemplateRef('matches')
function submit(delta: number, firstId: string | undefined) {
  if (!matches.value?.step(delta) && firstId) void select(firstId)
}
const catalogPanel = useTemplateRef('catalogPanel')
const toggle = useTemplateRef('toggle')
let screen: MediaQueryList | undefined

function resize() {
  narrow.value = !!screen?.matches
  sidebar.value = !narrow.value
}
onMounted(async () => {
  screen = window.matchMedia('(max-width: 760px)')
  resize()
  screen.addEventListener('change', resize)
  sources.value = await loadManual()
  await nextTick()
  scroll.value?.focus({ preventScroll: true })
})
onBeforeUnmount(() => screen?.removeEventListener('change', resize))

async function select(id?: string, origin: 'link' | 'navigation' = 'navigation') {
  jumpOnOpen.value = origin !== 'link'
  if (!id) query.value = ''
  manual.select(id)
  if (page.value) catalogPanel.value?.expand(page.value.type)
  if (narrow.value) sidebar.value = false
  await nextTick()
  if (scroll.value) {
    scroll.value.scrollTop = 0
    if (jumpOnOpen.value) matches.value?.first()
    scroll.value.focus({ preventScroll: true })
  }
}
function dismiss() {
  if (!narrow.value || !sidebar.value) return
  sidebar.value = false
  nextTick(() => toggle.value?.focus())
}
async function toggleSidebar() {
  sidebar.value = !sidebar.value
  await nextTick()
  if (sidebar.value) catalogPanel.value?.focus()
}
</script>
<template>
  <div class="manual" @keydown.esc.stop="dismiss">
    <button
      v-if="sidebar && narrow"
      type="button"
      class="dismiss"
      tabindex="-1"
      :aria-label="t.manual.close"
      @click="dismiss"
    ></button>
    <ManualSidebar
      v-show="sidebar"
      ref="catalogPanel"
      v-model="query"
      :current="manual.current"
      :groups="groups"
      :pages="catalog.pages"
      @submit="submit"
      @select="select"
    />
    <section class="reading" :inert="narrow && sidebar">
      <header>
        <button
          ref="toggle"
          type="button"
          :aria-expanded="sidebar"
          :aria-label="t.manual.catalog"
          :title="t.manual.catalog"
          @click="toggleSidebar"
        >
          <AppIcon name="panel" />
        </button>
        <template v-if="page">
          <button type="button" @click="select()">{{ t.sidebar.ribbon.manual }}</button>
          <AppIcon name="right" />{{ t.manual.groups[page.type] }}
        </template>
        <template v-else>{{ t.manual.home }}</template>
        <span class="spacer" />
        <ManualMatches
          ref="matches"
          v-if="term && article && scroll"
          :paper="scroll"
          :article="article"
          :term="term"
          :jump-on-open="jumpOnOpen"
          @reveal="outline?.update()"
        />
        <button
          v-if="outline?.compact"
          class="outline-toggle"
          type="button"
          :aria-label="t.manual.toc"
          :title="t.manual.toc"
          :aria-expanded="outline.open"
          @click="outline.toggle()"
        >
          <AppIcon name="list" />
        </button>
      </header>
      <main ref="scroll" tabindex="-1" class="paper" :aria-label="page?.title ?? t.sidebar.ribbon.manual">
        <ManualArticle v-if="page" :page="page" @select="select($event, 'link')" @ready="article = $event" />
        <ManualOverview v-else :groups="groups" @select="select" />
      </main>
      <ManualOutline v-if="article && scroll" ref="outline" :paper="scroll" :article="article" />
    </section>
  </div>
</template>
<style scoped src="./manual.css"></style>
