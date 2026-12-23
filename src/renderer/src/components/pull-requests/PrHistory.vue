<script setup lang="ts">
import { computed } from 'vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import { usePrMessages } from '../../composables/use-pr-messages'
import { currentLocale } from '../../composables/use-i18n'
defineProps<{ pr: PullRequest }>()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
</script>
<template>
  <p v-for="(change, i) in pr.assignments" :key="i">
    {{ new Date(change.at).toLocaleString(currentLocale()) }} · {{ change.from || m.notAssigned }} →
    {{ change.to || m.notAssigned }}
  </p>
  <p v-if="pr.approval">
    {{ m.approved }} · {{ pr.approvedAt ? new Date(pr.approvedAt).toLocaleString(currentLocale()) : '' }} ·
    {{ pr.approval }}
  </p>
</template>
