<script setup lang="ts">
/** Die Zielsession der Wissensquellen, ausdrücklich gewählt (M15, Ticket 63). */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextSourcesStore } from '../../stores/work-context-sources'

defineProps<{ sessions: readonly { id: string; title?: string | undefined }[] }>()

const t = useMessages()
const words = computed(() => t.value.workContextSources)
const sources = useWorkContextSourcesStore()
</script>

<template>
  <h2>{{ words.chooseSession }}</h2>
  <p v-if="!sessions.length" role="status">{{ words.noSessions }}</p>
  <button v-for="item in sessions" :key="item.id" type="button" class="button full" @click="sources.choose(item.id)">
    {{ item.title ?? item.id }}
  </button>
</template>

<style scoped>
h2 {
  margin: 0;
  font-size: var(--text-base);
}
</style>
