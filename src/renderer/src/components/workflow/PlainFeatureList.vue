<script setup lang="ts">
/** Ohne Epics: eine flache Liste der Features nach Dringlichkeit, sonst der leere Zustand. */
import type { Feature } from '../../../../shared/workflow/model'
import type { FeatureStats } from '../../workflow/feature-list'
import FeatureListEmpty from './FeatureListEmpty.vue'
import FeatureRows from './FeatureRows.vue'

defineProps<{
  features: readonly Feature[]
  stats: ReadonlyMap<string, FeatureStats>
  query: string
  visibleCount: number
  sunsetCount: number
  missingInEmpty: boolean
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
    :query="query"
    :visible-count="visibleCount"
    :sunset-count="sunsetCount"
    :missing-in-empty="missingInEmpty"
    :root="root"
  />
</template>
