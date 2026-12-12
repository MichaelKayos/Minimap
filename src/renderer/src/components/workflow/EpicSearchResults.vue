<script setup lang="ts">
/** Mit Epics und Suchbegriff: flach, Epic-Karten und Features, in Epics mit „in <Epic>“. */
import type { EpicCard } from '../../../../shared/workflow/backlog'
import type { Feature } from '../../../../shared/workflow/model'
import type { FeatureStats } from '../../workflow/feature-list'
import EpicRow from './EpicRow.vue'
import FeatureListEmpty from './FeatureListEmpty.vue'
import FeatureRows from './FeatureRows.vue'

defineProps<{
  found: { epics: readonly EpicCard[]; features: readonly Feature[] }
  stats: ReadonlyMap<string, FeatureStats>
  epicOf: (feature: Feature) => string | undefined
  query: string
  visibleCount: number
  sunsetCount: number
  missingInEmpty: boolean
  root: string
}>()
</script>

<template>
  <div
    v-if="found.epics.length || found.features.length"
    id="feature-list"
    class="flat"
    aria-labelledby="feature-list-heading"
    role="group"
  >
    <ul v-if="found.epics.length" class="card-list">
      <li v-for="card in found.epics" :key="card.id">
        <EpicRow :card="card" compact />
      </li>
    </ul>
    <FeatureRows v-if="found.features.length" :features="found.features" :stats="stats" :epic-of="epicOf" />
  </div>
  <FeatureListEmpty
    v-else
    kind="epics"
    :query="query"
    :visible-count="visibleCount"
    :sunset-count="sunsetCount"
    :missing-in-empty="missingInEmpty"
    :root="root"
  />
</template>

<style scoped src="./epic-card-list.css"></style>

<style scoped>
.flat {
  display: grid;
  gap: 8px;
}
</style>
