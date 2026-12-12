<script setup lang="ts">
/** Die Liste auf der Seite eines Epics: seine Features nach Dringlichkeit, sonst der leere Zustand. */
import type { EpicCard } from '../../../../shared/workflow/backlog'
import type { Feature } from '../../../../shared/workflow/model'
import type { FeatureStats } from '../../workflow/feature-list'
import FeatureListEmpty from './FeatureListEmpty.vue'
import FeatureRows from './FeatureRows.vue'

defineProps<{
  card: EpicCard
  features: readonly Feature[]
  stats: ReadonlyMap<string, FeatureStats>
  query: string
  sunsetCount: number
  root: string
}>()
</script>

<template>
  <FeatureRows
    v-if="features.length"
    list-id="feature-list"
    labelledby="feature-list-heading"
    :features="features"
    :stats="stats"
  />
  <FeatureListEmpty
    v-else
    kind="epic"
    :epic-id="card.id"
    :query="query"
    :visible-count="card.members.length"
    :sunset-count="sunsetCount"
    :missing-in-empty="false"
    :root="root"
  />
</template>
