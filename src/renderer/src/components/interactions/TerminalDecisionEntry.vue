<script setup lang="ts">
/**
 * Der Einstieg im Kopf einer Terminal-Session (agent-driven-interactions/34, E5, `terminalSession.header`): die Art
 * der Interaktion mit ihrem Statuswort. Er bleibt, auch wenn das Terminal keinen anklickbaren Verweis zeigt. Ein
 * Klick öffnet die Großansicht mit Rücksprung in diese Session, die gewählte Interaktion der Session mit ihrem
 * Entwurf, sonst die dringendste. Eine native Session zeigt ihre Interaktionen im Gespräch; dort fehlt er.
 */
import { computed } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import { useMessages } from '../../composables/use-i18n'
import { sessionChainOf, showSessionDecision } from '../../composables/use-terminal-decisions'
import { entryKindOf, headerTarget } from '../../interactions/terminal-target'
import { useInteractionsStore } from '../../stores/interactions'
import { useSessionsStore } from '../../stores/sessions'
import InteractionStatus from './InteractionStatus.vue'

const props = defineProps<{ sessionId?: SessionId | undefined }>()

const t = useMessages()
const store = useInteractionsStore()
const sessions = useSessionsStore()

const target = computed(() => {
  const id = props.sessionId
  if (!id || sessions.sessions?.some((one) => one.id === id && one.kind === 'native')) return undefined
  return headerTarget(store.items, sessionChainOf(id), store.chosen)
})
const word = computed(() => target.value && t.value.interactions.terminalEntry[entryKindOf(target.value)])
const name = computed(() => target.value && t.value.interactions.questionName(target.value.title))

function open(): void {
  if (props.sessionId && target.value) void showSessionDecision(props.sessionId, target.value.interactionId)
}
</script>

<template>
  <button
    v-if="target"
    type="button"
    class="button quiet small terminal-decision"
    :title="name"
    :data-interaction="target.interactionId"
    @click="open"
  >
    {{ word }} <InteractionStatus :item="target" />
  </button>
</template>

<style scoped>
.terminal-decision {
  gap: 6px;
}
</style>
