<script setup lang="ts">
/** Filter und Sortierung über dem Backlog, in einer Zeile, die seitlich rollt. Zur Wahl steht nur, was in der Liste vorkommt. */
import { ArrowDownUp } from '@lucide/vue'
import { computed } from 'vue'
import type { RemotePull } from '../../../../../shared/remote/pulls'
import AppIcon from '../../../components/ui/AppIcon.vue'
import { usePrMessages } from '../../../composables/use-pr-messages'
import { useRemoteText } from '../../composables/use-remote-text'
import { laneOf, noFilter, pullGroups, pullSorts, type PullFilter } from '../../pulls/pull-list'
import FilterChip from './FilterChip.vue'
import ProjectFilter from './ProjectFilter.vue'

const props = defineProps<{
  /** Die Pull Requests des gewählten Projekts, ungefiltert. */
  rows: RemotePull[]
  projects: string[]
}>()
const project = defineModel<string>('project', { required: true })
const filter = defineModel<PullFilter>('filter', { required: true })
const t = useRemoteText()
const messages = usePrMessages()

/** Was vorkommt, und was gewählt ist, auch wenn es inzwischen nicht mehr vorkommt. */
function present<Value extends string>(values: (Value | null | undefined)[], chosen: Value | undefined): Value[] {
  return [...new Set([...values, chosen])].filter((value) => !!value) as Value[]
}
const lanes = computed(() => {
  const counts = new Map(pullGroups(props.rows).map(({ lane, rows }) => [lane, rows.length]))
  return present(props.rows.map(laneOf), filter.value.lane)
    .toSorted((a, b) => order(a) - order(b))
    .map((value) => ({ value, name: `${t.value.pulls.lanes[value]} · ${counts.get(value) ?? 0}` }))
})
const order = (lane: string): number => Object.keys(t.value.pulls.lanes).indexOf(lane)
const stages = computed(() => {
  const found = present(
    props.rows.map(({ stage }) => stage),
    filter.value.stage
  )
  const words = Object.entries(messages.value.pullRequests.stages)
  return words.flatMap(([stage, name]) => found.filter((value) => value === stage).map((value) => ({ value, name })))
})
const checks = computed(() =>
  present(
    props.rows.map(({ ci }) => ci),
    filter.value.ci
  ).map((value) => ({ value, name: t.value.pulls.ci[value] }))
)
const sorts = computed(() => pullSorts.map((value) => ({ value, name: t.value.pulls.sorts[value] })))
const narrowed = computed(() => !!(project.value || filter.value.lane || filter.value.stage || filter.value.ci))
const change = (part: Partial<PullFilter>): void => void (filter.value = { ...filter.value, ...part })
function clear(): void {
  project.value = ''
  filter.value = { ...noFilter(), sort: filter.value.sort }
}
</script>

<template>
  <div class="chips" role="group" :aria-label="t.pulls.filter.name">
    <FilterChip
      :label="t.pulls.filter.sort"
      :value="filter.sort"
      :options="sorts"
      always
      @pick="change({ sort: $event ?? 'status' })"
    >
      <template #icon><ArrowDownUp :size="16" aria-hidden="true" /></template>
    </FilterChip>
    <ProjectFilter v-model="project" :projects="projects" />
    <FilterChip
      v-if="lanes.length"
      :label="t.pulls.filter.lane"
      :value="filter.lane"
      :options="lanes"
      @pick="change({ lane: $event })"
    />
    <FilterChip
      v-if="stages.length"
      :label="t.pulls.filter.stage"
      :value="filter.stage"
      :options="stages"
      @pick="change({ stage: $event })"
    />
    <FilterChip
      v-if="checks.length"
      :label="t.pulls.filter.ci"
      :value="filter.ci"
      :options="checks"
      @pick="change({ ci: $event })"
    />
    <span v-if="narrowed" class="clears">
      <button type="button" class="clear" :aria-label="t.pulls.filter.clear" @click="clear">
        <AppIcon name="close" />
      </button>
    </span>
  </div>
</template>

<style scoped>
/* Am Ende, damit die Filter stehen bleiben, und immer im Bild: Was darunter durchrollt, endet vor dem Knopf. */
.clears {
  position: sticky;
  right: -16px;
  display: flex;
  flex: none;
  margin: 0 -16px 0 -8px;
  padding: 0 16px 0 8px;
  background: var(--base);
}

.clear {
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
  cursor: pointer;
}

.clear::after {
  position: absolute;
  inset: -6px -5px;
  content: '';
}
</style>
