<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import { useInboxAttentionStore } from '../../stores/inbox-attention'

const t = useMessages()
const attention = useInboxAttentionStore()
</script>
<template>
  <span v-if="attention.total" class="title-attention status-needs-you status-word">
    {{ t.workflow.needsYou.count(attention.total) }}
  </span>
</template>
<style scoped>
.title-attention {
  font-size: var(--text-s);
  white-space: nowrap;
  padding-inline: 8px;
}
</style>
