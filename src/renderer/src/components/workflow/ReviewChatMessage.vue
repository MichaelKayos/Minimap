<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import { useInboxStore } from '../../stores/inbox'
import { nameOf } from '../../agent-inbox/threads'
import { formatWait } from '../../util/format'
import { useNow } from '../../composables/use-now'
import InboxMessageDeliveries from '../agent-inbox/InboxMessageDeliveries.vue'
defineProps<{
  message: InboxMessage
  at: number
  returned: number | undefined
  pending: boolean
  question: string | undefined
}>()
const inbox = useInboxStore()
const now = useNow()
const t = useMessages()
const words = computed(() => t.value.workflow.reviewChat)
const name = (id: string) => nameOf(id, inbox.recipients, t.value.inbox.owner)
</script>
<template>
  <strong>{{ name(message.from) }} → {{ message.to.map(name).join(', ') }}</strong>
  <small v-if="returned">{{ at > returned ? words.after : words.before }}</small>
  <blockquote v-if="question">{{ words.reply }} · {{ question }}</blockquote>
  <p>{{ message.body }}</p>
  <small v-if="pending">{{ words.pending }} · {{ formatWait(at, now) }}</small>
  <InboxMessageDeliveries :message="message" />
</template>
