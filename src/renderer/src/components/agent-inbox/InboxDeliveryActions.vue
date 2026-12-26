<script setup lang="ts">
import { computed } from 'vue'
import type { Delivery } from '../../../../shared/agent-inbox/delivery'
import { needsDecision } from '../../../../shared/agent-inbox/delivery-actions'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ delivery: Delivery; failed: boolean }>()
const emit = defineEmits<{ transcript: []; decide: []; open: [threadId: string, messageId: string] }>()
const t = useMessages()
const blocker = computed(() => props.delivery.blockedBy)
</script>

<template>
  <button v-if="delivery.sessionId" class="button quiet" type="button" @click="emit('transcript')">
    {{ t.inbox.transcript.open }}
  </button>
  <button v-if="needsDecision(delivery)" class="button small" type="button" @click="emit('decide')">
    {{ t.inbox.delivery.decide }}
  </button>
  <button v-if="blocker" class="button quiet" type="button" @click="emit('open', blocker.threadId, blocker.messageId)">
    {{ t.inbox.delivery.openBlocker }}
  </button>
  <span v-if="failed" role="alert">{{ t.inboxJobs.error.unavailable }}</span>
</template>
