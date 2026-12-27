<script setup lang="ts">
/**
 * Ohne Epics: eine flache Liste der Features nach der Priorität (beim Suchen nach Dringlichkeit), sonst der
 * leere Zustand. Ohne Suche und mit gelesener Konfiguration ordnet der Nutzer sie (workflow-board/61); das
 * schreibt `looseFeatures`.
 */
import { computed } from 'vue'
import type { Feature } from '../../../../shared/workflow/model'
import type { PriorityList } from '../../../../shared/workflow/priority-moves'
import type { FeatureStats } from '../../workflow/feature-list'
import FeatureListEmpty from './FeatureListEmpty.vue'
import FeatureRows from './FeatureRows.vue'
import LocalOrder from './LocalOrder.vue'

const props = defineProps<{
  features: readonly Feature[]
  stats: ReadonlyMap<string, FeatureStats>
  query: string
  visibleCount: number
  sunsetCount: number
  missingInEmpty: boolean
  root: string
  /** Die Konfiguration ist gelesen; davor stehen hier auch Features mit Epic. */
  configured: boolean
}>()

const order = computed<PriorityList | undefined>(() =>
  props.configured && !props.query ? { kind: 'features', epic: '' } : undefined
)
</script>

<template>
  <template v-if="features.length">
    <LocalOrder v-if="order" />
    <FeatureRows
      list-id="feature-list"
      labelledby="feature-list-heading"
      :features="features"
      :stats="stats"
      :order="order"
    />
  </template>
  <FeatureListEmpty
    v-else
    :query="query"
    :visible-count="visibleCount"
    :sunset-count="sunsetCount"
    :missing-in-empty="missingInEmpty"
    :root="root"
  />
</template>
