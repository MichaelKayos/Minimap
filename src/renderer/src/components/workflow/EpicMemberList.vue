<script setup lang="ts">
/**
 * Die Liste auf der Seite eines Epics: seine Features nach der Priorität, sonst der leere Zustand.
 * Ohne Suche und mit Eintrag in `epics` ordnet der Nutzer sie (workflow-board/61); das schreibt die
 * `features` des Epics.
 */
import { computed } from 'vue'
import type { EpicCard } from '../../../../shared/workflow/backlog'
import type { Feature } from '../../../../shared/workflow/model'
import type { PriorityList } from '../../../../shared/workflow/priority-moves'
import type { FeatureStats } from '../../workflow/feature-list'
import FeatureListEmpty from './FeatureListEmpty.vue'
import FeatureRows from './FeatureRows.vue'
import LocalOrder from './LocalOrder.vue'

const props = defineProps<{
  card: EpicCard
  features: readonly Feature[]
  stats: ReadonlyMap<string, FeatureStats>
  query: string
  sunsetCount: number
  root: string
  /** Die Konfiguration ist gelesen. */
  configured: boolean
}>()

const order = computed<PriorityList | undefined>(() =>
  props.configured && props.card.listed && !props.query ? { kind: 'features', epic: props.card.id } : undefined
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
    kind="epic"
    :epic-id="card.id"
    :query="query"
    :visible-count="card.members.length"
    :sunset-count="sunsetCount"
    :missing-in-empty="false"
    :root="root"
  />
</template>
