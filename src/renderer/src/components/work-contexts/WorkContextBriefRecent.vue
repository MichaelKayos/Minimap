<script setup lang="ts">
/**
 * Was sich an einem Arbeitsstand tut, in der Kurzansicht rechts (M15, Ticket 56, 61, 76; Clickdummy
 * `mini`): offene Vorschläge und Reviews als Zahl, darunter die drei jüngsten Versionen mit Urheber
 * und Zeitpunkt. Liest nur.
 */
import { computed, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextReviews } from '../../composables/use-work-context-reviews'
import { useWorkContextSuggestionsStore } from '../../stores/work-context-suggestions'
import { useWorkContextVersionsStore } from '../../stores/work-context-versions'
import { versionRows } from '../../work-contexts/versions'
import WorkContextVersionLabel from './WorkContextVersionLabel.vue'

const props = defineProps<{ id: string; revision: number }>()

const t = useMessages()
const versions = useWorkContextVersionsStore()
const suggestions = useWorkContextSuggestionsStore()
const reviews = useWorkContextReviews(() => props.id)
watch(
  () => [props.id, props.revision] as const,
  ([id]) => void versions.load(id),
  { immediate: true }
)
const loaded = computed(() => versions.versions[props.id])
const rows = computed(() => versionRows(loaded.value?.history ?? [], loaded.value?.milestones ?? []).slice(0, 3))
const open = computed(() => suggestions.contributions[props.id]?.suggestions.length ?? 0)
</script>

<template>
  <div class="recent">
    <p class="counts">
      <span v-if="open">{{ t.workContextSuggestions.heading }} <span class="count">{{ open }}</span> · </span>
      <span>{{ t.workContextReviews.tab }} <span class="count">{{ reviews.open.length }}</span></span>
    </p>
    <template v-if="rows.length">
      <b>{{ t.workContextVersions.recent }}</b>
      <ol class="rows">
        <li v-for="row in rows" :key="row.revision"><WorkContextVersionLabel :row="row" /></li>
      </ol>
    </template>
  </div>
</template>

<style scoped>
.recent {
  display: grid;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}

.counts {
  margin: 0;
  font-size: var(--text-s);
}

.count {
  color: var(--muted);
}

.rows {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-s);
}
</style>
