<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import AppIcon from '../ui/AppIcon.vue'
import { useMessages } from '../../composables/use-i18n'
import type { ManualGroup, ManualPage } from '../../manual/catalog'
import { indexManual, searchManual } from '../../manual/search'

const props = defineProps<{
  pages: ManualPage[]
  groups: ManualGroup[]
  current: string | undefined
}>()
const query = defineModel<string>({ required: true })
const emit = defineEmits<{ select: [id?: string]; submit: [delta: number, firstId: string | undefined] }>()
const t = useMessages()
const input = useTemplateRef('input')
const term = computed(() => query.value.trim())
const collapsed = ref(new Set<ManualPage['type']>())
const index = shallowRef<Awaited<ReturnType<typeof indexManual>>>()
const results = computed(() => searchManual(index.value ?? [], term.value))
const started = ref(false)

watch(
  term,
  (value) => {
    if (value) started.value = true
  },
  { immediate: true }
)
watch(
  [started, () => props.pages],
  async ([active, pages], _, cleanup) => {
    if (!active) return
    index.value = undefined
    let stale = false
    cleanup(() => {
      stale = true
    })
    const entries = await indexManual(pages)
    if (!stale) index.value = entries
  },
  { immediate: true }
)

function clear() {
  query.value = ''
  input.value?.focus()
}
function submit(event: KeyboardEvent) {
  if (!event.isComposing) emit('submit', event.shiftKey ? -1 : 1, results.value[0]?.page.id)
}
function expand(type: ManualPage['type']) {
  if (!term.value) collapsed.value.delete(type)
}
defineExpose({ focus: () => input.value?.focus(), expand })
</script>
<template>
  <aside class="catalog" :aria-label="t.manual.catalog">
    <button class="home" type="button" @click="emit('select')">{{ t.sidebar.ribbon.manual }}</button>
    <div class="lookup">
      <AppIcon name="search" />
      <input
        ref="input"
        v-model="query"
        :placeholder="t.manual.search"
        :aria-label="t.manual.search"
        @keydown.enter.prevent="submit"
        @keydown.esc="clear"
      />
      <button v-if="query" type="button" :aria-label="t.manual.clear" @click="clear"><AppIcon name="close" /></button>
    </div>
    <nav v-if="term" class="results" :aria-busy="!index">
      <p v-if="index" aria-live="polite">{{ results.length ? t.manual.results(results.length) : t.manual.empty }}</p>
      <button
        v-for="{ page, before, hit, after } in results"
        :key="page.id"
        type="button"
        :aria-current="page.id === current ? 'page' : undefined"
        @click="emit('select', page.id)"
      >
        <small>{{ t.manual.groups[page.type] }}</small>
        <strong :lang="page.language">{{ page.title }}</strong>
        <span :lang="page.language">{{ before }}<mark>{{ hit }}</mark>{{ after }}</span>
      </button>
    </nav>
    <nav v-else>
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
            :aria-current="p.id === current ? 'page' : undefined"
            @click="emit('select', p.id)"
          >
            <span :lang="p.language">{{ p.title }}</span><small v-if="p.fallback">{{ t.manual.english }}</small>
          </button>
        </template>
      </template>
    </nav>
  </aside>
</template>
<style scoped>
.catalog .home {
  font-weight: 600;
  margin: 8px 0;
  align-self: start;
}
nav {
  overflow: auto;
  padding: 3px 4px 40px;
  color: var(--muted);
}
nav button {
  width: 100%;
  overflow-wrap: anywhere;
}
.catalog .category {
  margin-top: 9px;
  color: var(--text);
  font-weight: 600;
  padding-left: 2px;
}
.catalog .entry {
  padding-left: 25px;
}
small {
  font-size: var(--text-s);
  color: var(--muted);
}

.lookup {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  padding: 0 6px;
  margin: 0 4px 12px;
  color: var(--muted);
}
.lookup:focus-within {
  border-color: var(--accent);
}
.lookup input {
  background: none;
  color: var(--text);
  outline: none;
  border: none;
  min-width: 0;
  flex: 1;
  height: 32px;
}
.lookup input::placeholder {
  color: var(--muted);
}
.catalog .lookup button {
  padding: 3px;
}

.catalog .results button {
  display: grid;
  gap: 3px;
  padding: 10px 8px;
  margin-bottom: 4px;
}
.results strong {
  color: var(--text);
}
.results p {
  margin: 0 8px 8px;
}

.results span {
  font-size: var(--text-s);
  color: var(--muted);
}
mark {
  background: var(--selected);
  color: var(--text);
  outline: 1px solid var(--line-accent);
  border-radius: var(--radius-s);
}
</style>
