<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { OutlineEntry } from '../../preview/document-outline'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ entries: OutlineEntry[]; current: number }>()
const emit = defineEmits<{ jump: [entry: OutlineEntry] }>()
const t = useMessages()
const folded = ref(new Set<string>())
const rows = computed(() =>
  props.entries.filter((entry) => !entry.parents.some((parent) => folded.value.has(props.entries[parent]!.id)))
)
function fold(id: string): void {
  if (folded.value.has(id)) folded.value.delete(id)
  else folded.value.add(id)
}

watch(
  () => props.current,
  () => {
    for (const parent of props.entries[props.current]?.parents ?? []) folded.value.delete(props.entries[parent]!.id)
  }
)
</script>

<template>
  <nav :aria-label="t.files.outline.title">
    <div
      v-for="entry in rows"
      :key="entry.id"
      class="row"
      :style="{ paddingInlineStart: entry.parents.length * 12 + 'px' }"
    >
      <button
        v-if="entry.hasChildren"
        type="button"
        class="fold"
        :aria-label="t.files.outline.fold(entry.title)"
        :aria-expanded="!folded.has(entry.id)"
        @click="fold(entry.id)"
      >
        <AppIcon name="right" />
      </button>
      <button
        type="button"
        class="jump"
        :aria-current="entries[current] === entry ? 'location' : undefined"
        :title="entry.title"
        @click="emit('jump', entry)"
      >
        {{ entry.title }}
      </button>
    </div>
  </nav>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
}
nav {
  overflow: auto;
  min-height: 0;
  padding: 4px 8px 12px;
}
.row button {
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
  min-height: 30px;
}
.fold {
  flex: 0 0 24px;
  padding: 2px;
}
.fold[aria-expanded='true'] {
  transform: rotate(90deg);
}
.jump {
  flex: 1;
  min-width: 0;
  text-align: start;
  padding: 5px 6px;
  overflow-wrap: anywhere;
  white-space: normal;
}
.jump:first-child {
  margin-inline-start: 24px;
}
.row button:hover {
  color: var(--text);
  background: var(--hover);
}
.row .jump[aria-current] {
  color: var(--accent);
  background: var(--selected);
}
</style>
