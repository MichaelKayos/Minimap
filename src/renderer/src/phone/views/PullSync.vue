<script setup lang="ts">
/** Wie alt der Abgleich mit der Plattform je Projekt ist oder warum sich der Stand nicht lesen ließ. */
import type { RemotePullList } from '../../../../shared/remote/pulls'
import { usePrMessages } from '../../composables/use-pr-messages'
import { useRemoteText } from '../composables/use-remote-text'
import AgeWord from './AgeWord.vue'

defineProps<{ projects: RemotePullList['projects'] }>()
const t = useRemoteText()
const messages = usePrMessages()
</script>

<template>
  <ul class="synced">
    <li v-for="(state, index) in projects" :key="index">
      <b v-if="projects.length > 1">{{ state.name }}</b>
      <span v-if="state.problem">{{ t.pulls.problem[state.problem] }}</span>
      <span v-else-if="state.syncedMs === undefined">{{ t.pulls.neverSynced }}</span>
      <span v-else>{{ messages.pullRequests.synced }} <AgeWord :ms="state.syncedMs" /></span>
    </li>
  </ul>
</template>

<style scoped>
.synced {
  margin: 8px 0 4px;
  padding: 0;
  color: var(--muted);
  font-size: var(--text-m);
  list-style: none;
}

.synced li {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
}
</style>
