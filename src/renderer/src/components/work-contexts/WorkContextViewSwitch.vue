<script setup lang="ts">
/**
 * Die Reiter im Editor eines Arbeitsstands (Ticket 54, 56, 58, 64, 67, 76) in der Folge des
 * Clickdummys: Inhalt, Sessions, Reviews mit der Zahl offener Reviews, Versionen, Freigaben,
 * Ableitungen und Markdown. Die Struktur gehört zum Inhalt (`tabOf`).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { WORK_CONTEXT_TABS, tabOf, type WorkContextView } from '../../work-contexts/editor'

defineProps<{ openReviews: number }>()
const view = defineModel<WorkContextView>({ required: true })

const t = useMessages()
const words = computed(() => t.value.workContextStructure)
/** Die Beschriftung eines Reiters; Reviews tragen zusätzlich ihre Zahl. */
const labels = computed<Record<(typeof WORK_CONTEXT_TABS)[number], string>>(() => ({
  content: words.value.views.content,
  rights: words.value.views.rights,
  versions: t.value.workContextVersions.heading,
  sessions: t.value.workContextSessions.tab,
  reviews: t.value.workContextReviews.tab,
  derivations: t.value.workContextDerivations.tab,
  exchange: t.value.workContextExchange.tab
}))
</script>

<template>
  <div class="views segmented" role="group" :aria-label="words.views.label">
    <button
      v-for="item in WORK_CONTEXT_TABS"
      :key="item"
      type="button"
      :aria-pressed="tabOf(view) === item"
      @click="view = item"
    >
      <template v-if="item === 'reviews'">{{ labels[item] }} <span class="count">{{ openReviews }}</span></template>
      <template v-else>{{ labels[item] }}</template>
    </button>
  </div>
</template>

<style scoped>
/* Die Reiter als Segmente (styles/buttons.css): Der gewählte liegt getönt mit Rahmen in der Rille. */
.views {
  flex-wrap: wrap;
  justify-self: start;
  max-width: 100%;
}

.count {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
