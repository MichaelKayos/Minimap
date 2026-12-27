<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { ReviewMessage } from '../../../../shared/workflow/review-thread'
import { useCapabilitiesStore } from '../../stores/capabilities'
import { useParticipantName } from '../../composables/use-review-names'
import { formatWait } from '../../util/format'
import { useNow } from '../../composables/use-now'
defineProps<{
  message: ReviewMessage
  at: number
  returned: number | undefined
  pending: boolean
  question: string | undefined
}>()
const capabilities = useCapabilitiesStore()
const now = useNow()
const t = useMessages()
const words = computed(() => t.value.workflow.reviewChat)
const name = useParticipantName()
/** Die Zustellungen einer Nachricht zeigt der Anbieter der Gespräche; ohne ihn keine. */
const deliveries = computed(() => capabilities.get('review-threads')?.deliveries)
</script>
<template>
  <strong>{{ name(message.from) }} → {{ message.to.map(name).join(', ') }}</strong>
  <small v-if="returned">{{ at > returned ? words.after : words.before }}</small>
  <blockquote v-if="question">{{ words.reply }} · {{ question }}</blockquote>
  <p>{{ message.body }}</p>
  <small v-if="pending">{{ words.pending }} · {{ formatWait(at, now) }}</small>
  <component :is="deliveries" v-if="deliveries" :message="message" />
</template>
