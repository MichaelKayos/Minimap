<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import ManualCategory from './ManualCategory.vue'
import ManualResults from './ManualResults.vue'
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
function toggle(type: ManualPage['type']) {
  if (collapsed.value.has(type)) collapsed.value.delete(type)
  else collapsed.value.add(type)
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
      <button v-if="query" class="clear" type="button" :aria-label="t.manual.clear" @click="clear">
        <AppIcon name="close" />
      </button>
    </div>
    <ManualResults
      v-if="term"
      :loading="!index"
      :results="results"
      :current="current"
      @select="emit('select', $event)"
    />
    <nav v-else>
      <ManualCategory
        v-for="group in groups"
        :key="group.type"
        :group="group"
        :current="current"
        :collapsed="collapsed.has(group.type)"
        @toggle="toggle(group.type)"
        @select="emit('select', $event)"
      />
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
nav :deep(button) {
  width: 100%;
  overflow-wrap: anywhere;
}
nav :deep(small) {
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
.lookup .clear {
  padding: 3px;
}
</style>
