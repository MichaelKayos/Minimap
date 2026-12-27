<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import InboxChoice from './InboxChoice.vue'
const mode = defineModel<InboxMessage['continuation']>({ default: 'none' })
const conditions = ['none', 'first', 'all'] as const
const t = useMessages()
</script>
<template>
  <InboxChoice v-model="mode" :label="t.inboxJobs.continuation" :options="conditions" :names="t.inboxJobs.conditions" />
</template>
