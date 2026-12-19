<script setup lang="ts">
/** Die Stände je Projekt und die früheren Wissensquellen der gewählten Session (M15, Ticket 63). */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextSourcesStore } from '../../stores/work-context-sources'
import { earlierRows, sourceGroups } from '../../work-contexts/sources'
import SessionSourceRow from './SessionSourceRow.vue'

const props = defineProps<{ session: string; target: string }>()

const t = useMessages()
const words = computed(() => t.value.workContextSources)
const sources = useWorkContextSourcesStore()
const groups = computed(() => sourceGroups(sources.view))
const earlier = computed(() => earlierRows(sources.view, props.session, words.value))
</script>

<template>
  <p class="meta target"><b>{{ words.target(target) }}</b> · {{ words.readOnly }}</p>
  <section v-for="group in groups" :key="group.projectId" class="group">
    <h2>{{ group.project }}<template v-if="group.foreign"> · {{ words.foreign }}</template></h2>
    <SessionSourceRow v-for="row in group.rows" :key="row.id" :row="row" />
  </section>
  <section v-if="earlier.length" class="group">
    <h2>{{ words.earlier }}</h2>
    <p v-for="item in earlier" :key="item.id" class="meta">{{ item.label }}</p>
  </section>
</template>

<style scoped>
h2 {
  margin: 0;
  font-size: var(--text-base);
}

.meta {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.group {
  display: grid;
  gap: 6px;
}
</style>
