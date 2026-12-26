<script setup lang="ts">
/** Oben in der Übersicht eines Pull Requests, was gerade ansteht: der Autopilot, seine Frage, rote Prüfungen und die Sessions dazu. */
import type { RemoteRequest, RemoteRow } from '../../../../../shared/remote'
import type { RemotePull } from '../../../../../shared/remote/pulls'
import FailedChecks from './FailedChecks.vue'
import HandoverState from '../ui/HandoverState.vue'
import PullSessions from './PullSessions.vue'
import RequestCard from '../chat/RequestCard.vue'

defineProps<{
  handover: RemotePull['handover']
  /** Ob dieses Gerät übergeben und zurücknehmen darf. */
  allowed: boolean
  locked: boolean
  /** Die Frage des Autopiloten. */
  question: Pick<RemoteRequest, 'kind' | 'subject' | 'choices'> | undefined
  /** Die Namen der Prüfungen, die fehlschlugen. */
  failed: string[]
  sessions: RemoteRow[]
}>()
defineEmits<{ hand: [move: 'take-back' | 'resume']; checks: []; open: [row: RemoteRow] }>()
/** Die gewählte Antwort auf die Frage. */
const picked = defineModel<string>('picked', { required: true })
</script>

<template>
  <div v-if="handover" class="autopilot">
    <HandoverState
      :state="handover"
      :allowed="allowed"
      :locked="locked"
      @back="$emit('hand', 'take-back')"
      @resume="$emit('hand', 'resume')"
    />
  </div>
  <RequestCard v-if="question" v-model="picked" :request="question" />
  <FailedChecks v-if="failed.length" :names="failed" @open="$emit('checks')" />
  <PullSessions v-if="sessions.length" :sessions="sessions" @open="$emit('open', $event)" />
</template>

<style scoped>
.autopilot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 44px;
  margin-top: 8px;
}
</style>
