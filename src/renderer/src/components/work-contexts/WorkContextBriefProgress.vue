<script setup lang="ts">
/** Kopf und Kurzfortschritt der Aufgaben (M15, Ticket 54); ohne Aufgaben „Noch keine Aufgaben“ ohne Balken. */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ done: number; open: number }>()

const t = useMessages()
const words = computed(() => t.value.workContextStructure.tasks)
const total = computed(() => props.done + props.open)
</script>

<template>
  <div class="head">
    <b>{{ words.title }}</b>
    <small v-if="total" role="status">{{ words.progress(done, total) }}</small>
  </div>
  <progress v-if="total" :value="done" :max="total" :aria-label="words.progress(done, total)" />
  <p v-else class="none" role="status">{{ words.none }}</p>
</template>

<style scoped>
.head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
}

.head small,
.none {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

progress {
  width: 100%;
}
</style>
