<script setup lang="ts">
/** Wie alt der Abgleich ist, bei mehreren Projekten der älteste. */
import { computed } from 'vue'
import type { RemotePullList } from '../../../../../shared/remote/pulls'
import { usePrMessages } from '../../../composables/use-pr-messages'
import { syncAge } from '../../pulls/pull-list'
import AgeWord from '../ui/AgeWord.vue'

const props = defineProps<{ projects: RemotePullList['projects'] }>()
const messages = usePrMessages()
const age = computed(() => {
  const ages = props.projects.map(syncAge).filter((ms) => ms !== undefined)
  return ages.length ? Math.max(...ages) : undefined
})
</script>

<template>
  <span v-if="age !== undefined" class="sync truncate"
    >{{ messages.pullRequests.synced }}{{ ' ' }}<AgeWord :ms="age"
  /></span>
</template>
