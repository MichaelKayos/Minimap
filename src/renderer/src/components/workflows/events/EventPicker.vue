<script setup lang="ts">
import { computed, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { comboboxKey, steppedHighlight } from '../../../search/folder-search-logic'
import { eventGroups, eventTexts } from '../../../workflows/event-names'
import AppIcon from '../../ui/AppIcon.vue'

// Die Liste aller Ereignisse mit Suche (workflows/75). Der Fokus bleibt im Suchfeld; Esc meldet nur ihr Schließen.
const props = defineProps<{ selected: string }>()
const emit = defineEmits<{ choose: [event: string]; close: [] }>()
const texts = computed(eventTexts)
const id = useId()
const field = useTemplateRef('field')
const list = useTemplateRef('list')
const query = ref('')
const groups = computed(() => eventGroups(query.value, props.selected))
const names = computed(() => groups.value.flatMap(({ events }) => events.map(({ name }) => name)))
const active = ref(Math.max(0, names.value.indexOf(props.selected)))
const activeName = computed(() => names.value[active.value])
const optionId = (name: string) => `${id}-${name}`

function show() {
  list.value?.querySelector('.active')?.scrollIntoView?.({ block: 'nearest' })
}
watch(query, () => (active.value = 0))
watch(activeName, show, { flush: 'post' })
onMounted(() => {
  field.value?.focus()
  show()
})

function pressed(event: KeyboardEvent) {
  const key = event.isComposing ? undefined : comboboxKey(event)
  if (!key) return
  // Sonst schlösse Esc auch den Dialog darum.
  event.preventDefault()
  event.stopPropagation()
  if (key === 'escape') emit('close')
  else if (key === 'enter') choose()
  else active.value = steppedHighlight(active.value, key === 'down' ? 1 : -1, names.value.length) ?? 0
}
function choose() {
  if (activeName.value) emit('choose', activeName.value)
}
</script>
<template>
  <div class="event-picker">
    <div class="search">
      <AppIcon name="search" />
      <input
        ref="field"
        v-model="query"
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-autocomplete="list"
        :aria-controls="id"
        :aria-activedescendant="activeName && optionId(activeName)"
        :aria-label="texts.search"
        :placeholder="texts.search"
        autocomplete="off"
        spellcheck="false"
        @keydown="pressed"
      />
    </div>
    <p v-if="!groups.length" class="none" role="status">{{ texts.noMatch }}</p>
    <div :id="id" ref="list" class="list" role="listbox" :aria-label="texts.list" @mousedown.prevent>
      <div v-for="entry in groups" :key="entry.group" role="group" :aria-label="entry.group">
        <div class="group" aria-hidden="true">{{ entry.group }}</div>
        <div
          v-for="event in entry.events"
          :id="optionId(event.name)"
          :key="event.name"
          class="option"
          :class="{ active: event.name === activeName }"
          role="option"
          :aria-selected="event.name === selected"
          :data-event="event.name"
          @click="$emit('choose', event.name)"
        >
          <span>{{ event.label }}</span>
          <AppIcon v-if="event.name === selected" name="check" />
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.event-picker {
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  overflow: hidden;
}
.search {
  position: relative;
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--line);
}
.search :deep(svg) {
  position: absolute;
  left: 10px;
  color: var(--muted);
}
.search input {
  width: 100%;
  padding-left: 34px;
  border: 0;
  border-radius: 0;
  outline-offset: -2px;
}
.list {
  max-height: 232px;
  overflow: auto;
  padding: 4px;
}
.group {
  margin: 8px 8px 2px;
  font-size: var(--text-s);
  font-weight: 600;
  color: var(--muted);
}
.option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 30px;
  padding: 4px 8px;
  border-radius: var(--radius-s);
  cursor: pointer;
}
.option:hover {
  background: var(--hover);
}
.option.active {
  background: var(--selected);
}
.none {
  margin: 12px 8px;
  color: var(--muted);
}
@media (forced-colors: active) {
  .option.active {
    outline: 1px solid Highlight;
    outline-offset: -1px;
  }
}
</style>
