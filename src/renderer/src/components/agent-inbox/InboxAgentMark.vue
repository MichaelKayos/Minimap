<script setup lang="ts">
import { computed } from 'vue'
import { agentMark, providerName } from '../../agent-inbox/profiles'
import { useInboxStore } from '../../stores/inbox'
import { useInboxViewStore } from '../../stores/inbox-view'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ id: string; mailbox: boolean }>()
const memory = useInboxViewStore()
const t = useMessages()
const inbox = useInboxStore()
const provider = computed(() => inbox.recipients.find(({ id }) => id === props.id)?.provider)
const mark = computed(() => memory.preferences.marks?.[props.id] ?? agentMark(props.id, props.mailbox))
</script>
<template>
  <span
    class="agent-mark inbox-accent"
    :data-accent="mark.accent"
    :title="mailbox ? t.inboxProfile.external : providerName(provider, t)"
    aria-hidden="true"
    >{{ mark.symbol }}</span
  >
</template>
<style scoped>
.agent-mark {
  margin-inline-end: 6px;
  color: var(--muted);
}
</style>
