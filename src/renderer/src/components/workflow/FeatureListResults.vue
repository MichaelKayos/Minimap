<script setup lang="ts">
import { computed } from 'vue'
import { epicLabel, looseFeatures, type BacklogInput, type EpicCard } from '../../../../shared/workflow/backlog'
import type { backlogSearch } from '../../workflow/backlog-search'
import type { FeatureStats } from '../../workflow/feature-list'
import type { Feature } from '../../../../shared/workflow/model'
import EpicMemberList from './EpicMemberList.vue'
import EpicSearchResults from './EpicSearchResults.vue'
import EpicSections from './EpicSections.vue'
import PlainFeatureList from './PlainFeatureList.vue'
const props = defineProps<{
  backlog: ReturnType<typeof backlogSearch>
  cards: readonly EpicCard[]
  openCard: EpicCard | undefined
  input: BacklogInput
  visible: readonly Feature[]
  stats: ReadonlyMap<string, FeatureStats>
  sunsetCount: number
  missingInEmpty: boolean
  root: string
  configured: boolean
  looseOrder: readonly string[]
  environmentPath?: string | undefined
}>()
const loose = computed(() => looseFeatures(props.visible, props.looseOrder))
const epicFeatures = computed(() => props.visible.filter((feature) => feature.epic))
const epicTitleOf = (feature: Feature) => epicLabel(feature, props.input.epics)
</script>
<template>
  <!-- Die Seite eines Epics: seine Features nach Priorität. -->
  <EpicMemberList
    v-if="openCard"
    :card="openCard"
    :configured="configured"
    :features="backlog.inEpic"
    :stats="stats"
    :query="backlog.query"
    :sunset-count="sunsetCount"
    :root="root"
  />
  <EpicSearchResults
    v-else-if="cards.length && backlog.searching"
    :found="backlog.found"
    :stats="stats"
    :epic-of="epicTitleOf"
    :query="backlog.query"
    :visible-count="visible.length"
    :sunset-count="sunsetCount"
    :missing-in-empty="missingInEmpty"
    :root="root"
  />
  <EpicSections
    v-else-if="cards.length"
    :cards="cards"
    :epic-features="epicFeatures"
    :loose="loose"
    :input="input"
    :stats="stats"
    :environment-path="environmentPath"
  />

  <!-- Ohne Epics wie bisher. -->
  <PlainFeatureList
    v-else
    :features="backlog.plain"
    :configured="configured"
    :stats="stats"
    :query="backlog.query"
    :visible-count="visible.length"
    :sunset-count="sunsetCount"
    :missing-in-empty="missingInEmpty"
    :root="root"
  />
</template>
