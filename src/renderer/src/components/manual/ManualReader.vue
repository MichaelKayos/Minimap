<script setup lang="ts">
import { watch, computed, ref, shallowRef, useTemplateRef, onMounted, onBeforeUnmount, nextTick } from 'vue'
import AppIcon from '../ui/AppIcon.vue'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { loadManual, type ManualArticle as Source } from '../../manual/bundle'
import { selectCatalog } from '../../manual/catalog'
import { useManualStore } from '../../stores/manual'
import ManualOutline from './ManualOutline.vue'
import ManualArticle from './ManualArticle.vue'

const t = useMessages()
const manual = useManualStore()
const types = ['tutorial', 'how-to', 'reference', 'explanation'] as const
const icons = { tutorial: 'play', 'how-to': 'check', reference: 'list', explanation: 'layers' } as const
const sources = shallowRef<Source[]>([])
const catalog = computed(() => selectCatalog(sources.value, currentLanguage()))
const page = computed(() => (manual.current ? catalog.value.byId.get(manual.current) : undefined))
const groups = computed(() =>
  types.map((type) => ({ type, items: catalog.value.pages.filter((item) => item.type === type) }))
)
const collapsed = ref(new Set<Source['type']>())
const sidebar = ref(true)
const narrow = ref(false)
const scroll = useTemplateRef('scroll')
const article = shallowRef<HTMLElement>()
const outline = useTemplateRef('outline')
watch(page, () => {
  article.value = undefined
})

const home = useTemplateRef('home')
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

async function select(id?: string) {
  manual.select(id)
  if (page.value) collapsed.value.delete(page.value.type)
  if (narrow.value) sidebar.value = false
  await nextTick()
  if (scroll.value) {
    scroll.value.scrollTop = 0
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
  if (sidebar.value) home.value?.focus()
}
</script>
<template>
  <div class="manual" @keydown.esc="dismiss">
    <button
      v-if="sidebar && narrow"
      type="button"
      class="dismiss"
      tabindex="-1"
      :aria-label="t.manual.close"
      @click="dismiss"
    ></button>
    <aside v-show="sidebar" class="catalog" :aria-label="t.manual.catalog">
      <button ref="home" class="home" type="button" @click="select()">{{ t.sidebar.ribbon.manual }}</button>
      <nav>
        <template v-for="{ type, items } in groups" :key="type">
          <button
            type="button"
            class="category"
            :aria-expanded="!collapsed.has(type)"
            @click="collapsed.has(type) ? collapsed.delete(type) : collapsed.add(type)"
          >
            <AppIcon :name="collapsed.has(type) ? 'right' : 'down'" />{{ t.manual.groups[type] }}
          </button>
          <template v-if="!collapsed.has(type)">
            <button
              v-for="p in items"
              :key="p.id"
              type="button"
              class="entry"
              :aria-current="p.id === manual.current ? 'page' : undefined"
              @click="select(p.id)"
            >
              <span :lang="p.language">{{ p.title }}</span><small v-if="p.fallback">{{ t.manual.english }}</small>
            </button>
          </template>
        </template>
      </nav>
    </aside>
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
        <ManualArticle v-if="page" :page="page" @select="select" @ready="article = $event" />
        <div v-else class="start">
          <h1>{{ t.sidebar.ribbon.manual }}</h1>
          <section v-for="{ type, items } in groups" :key="type">
            <AppIcon :name="icons[type]" />
            <div>
              <h2>{{ t.manual.groups[type] }}</h2>
              <p>{{ t.manual.questions[type] }}</p>
            </div>
            <div class="links">
              <button type="button" v-for="p in items" :key="p.id" @click="select(p.id)">
                <span :lang="p.language">{{ p.title }}</span><small v-if="p.fallback">{{ t.manual.english }}</small
                ><AppIcon name="right" />
              </button>
            </div>
          </section>
        </div>
      </main>
      <ManualOutline v-if="article && scroll" ref="outline" :paper="scroll" :article="article" />
    </section>
  </div>
</template>
<style scoped src="./manual.css"></style>
