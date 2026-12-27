<script setup lang="ts">
/** Die Pull Requests der offenen Projekte und wie alt ihr Abgleich mit der Plattform ist. */
import { computed } from 'vue'
import type { RemotePull, RemotePullList } from '../../../../shared/remote/pulls'
import { usePrMessages } from '../../composables/use-pr-messages'
import { useProjectFilter } from '../composables/use-project-filter'
import { useRemoteText } from '../composables/use-remote-text'
import { shownPulls, type PullFilter } from '../pull-list'
import PullFilters from './PullFilters.vue'
import PullRow from './PullRow.vue'
import PullSync from './PullSync.vue'

/** Ohne `list` ist die erste noch unterwegs, mit `failed` ließ sie sich nicht lesen. */
const props = defineProps<{ list: RemotePullList | undefined; failed: boolean; selected: string | undefined }>()
defineEmits<{ open: [pull: RemotePull]; retry: [] }>()
const filter = defineModel<PullFilter>('filter', { required: true })
const chosen = defineModel<string>('project', { required: true })
const t = useRemoteText()
const messages = usePrMessages()
const names = computed(() => [...new Set(props.list?.projects.map(({ name }) => name))])
const project = useProjectFilter(() => names.value, chosen)
const rows = computed(() => shownPulls(props.list?.rows ?? [], filter.value, project.value))
/** Warum keine Zeile da steht. */
const nothing = computed(() => {
  if (!props.list?.projects.length) return t.value.noProject
  if (!props.list.rows.length) return t.value.pulls.empty
  return rows.value.length ? undefined : messages.value.pullRequests.noResults
})
const states = computed(() => props.list?.projects.filter(({ name }) => !project.value || name === project.value) ?? [])
</script>

<template>
  <h1 class="visually-hidden" tabindex="-1">{{ t.tabs.pulls }}</h1>
  <div class="scroll">
    <template v-if="list">
      <PullFilters v-model:filter="filter" v-model:project="project" :projects="names" :empty="!list.rows.length" />
      <PullSync :projects="states" />
      <p v-if="nothing" class="empty">{{ nothing }}</p>
      <ul v-else class="rows">
        <li v-for="pull in rows" :key="pull.id">
          <PullRow :pull="pull" :aria-current="selected === pull.id || undefined" @click="$emit('open', pull)" />
        </li>
      </ul>
    </template>
    <div v-else-if="failed" class="empty">
      <p role="alert">{{ t.pulls.unread }}</p>
      <button type="button" class="button" @click="$emit('retry')">{{ t.retry }}</button>
    </div>
    <p v-else class="empty" role="status">{{ t.loading }}</p>
  </div>
</template>
