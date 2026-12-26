<script setup lang="ts">
/** Der untere Rand des Formulars: speichern, eine Rückfrage dazu oder die gespeicherte Fassung freigeben. */
import { ref } from 'vue'
import { useRemoteText } from '../../composables/use-remote-text'
import ScreenDock from '../frame/ScreenDock.vue'
import ConfirmDock from '../sessions/ConfirmDock.vue'

defineProps<{
  allowed: boolean
  /** Es gibt etwas zu speichern. */
  changed: boolean
  /** Es hat einen Namen. */
  ready: boolean
  /** Die gespeicherte Fassung wartet auf ihre Freigabe. */
  waits: boolean
  /** Der Rechner verlangt ein Ja zu diesen Rechten. */
  widens: string | undefined
  locked: boolean
}>()
const emit = defineEmits<{ save: [confirmed: boolean]; discard: []; keep: []; approve: []; device: [] }>()
const t = useRemoteText()
/** Eine Freigabe gilt sofort, auch für Aufträge, die schon warten. */
const approving = ref(false)
function approve(): void {
  approving.value = false
  emit('approve')
}
</script>

<template>
  <ScreenDock v-if="!allowed">
    <p>{{ t.noRight }}</p>
    <button type="button" class="button" @click="$emit('device')">{{ t.toDevice }}</button>
  </ScreenDock>
  <ConfirmDock
    v-else-if="widens"
    :question="t.agents.widens(widens)"
    :action="t.agents.widen"
    :locked="locked"
    @confirm="$emit('save', true)"
    @cancel="$emit('keep')"
  />
  <ScreenDock v-else-if="changed" choice>
    <button type="button" class="button" :disabled="locked" @click="$emit('discard')">{{ t.cancel }}</button>
    <button type="button" class="button primary" :disabled="locked || !ready" @click="$emit('save', false)">
      {{ t.agents.save }}
    </button>
  </ScreenDock>
  <ConfirmDock
    v-else-if="waits && approving"
    :question="t.agents.confirmApprove"
    :action="t.agents.approve"
    :locked="locked"
    @confirm="approve"
    @cancel="approving = false"
  />
  <ScreenDock v-else-if="waits" choice>
    <button type="button" class="button primary" :disabled="locked" @click="approving = true">
      {{ t.agents.approve }}
    </button>
  </ScreenDock>
</template>
