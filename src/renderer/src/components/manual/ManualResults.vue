<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import type { searchManual } from '../../manual/search'
defineProps<{ results: ReturnType<typeof searchManual>; loading: boolean; current: string | undefined }>()
const emit = defineEmits<{ select: [id: string] }>()
const t = useMessages()
</script>
<template>
  <nav class="results" :aria-busy="loading">
    <p v-if="!loading" aria-live="polite">{{ results.length ? t.manual.results(results.length) : t.manual.empty }}</p>
    <button
      class="result"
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
</template>
<style scoped>
.results .result {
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
