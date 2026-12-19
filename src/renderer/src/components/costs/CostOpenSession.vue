<script setup lang="ts">
/**
 * „Session öffnen“ auf der Kostenseite einer Session (kosten/07): Vollbild wie ein Klick auf die Kachel. Nur eine
 * Session, die die Session-Liste kennt, lässt sich öffnen; sonst fehlt der Knopf.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSessionsStore } from '../../stores/sessions'
import { useTerminalsStore } from '../../stores/terminals'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ id: string }>()
const sessions = useSessionsStore()
const terminals = useTerminalsStore()
const t = useMessages()

const listed = computed(() => sessions.sessions?.find(({ id }) => id === props.id))
</script>

<template>
  <button
    v-if="listed"
    type="button"
    class="button quiet"
    data-cost-open-session
    @click="listed && terminals.openSession(listed)"
  >
    <AppIcon name="expand" /> {{ t.costs.actions.openSession }}
  </button>
</template>
