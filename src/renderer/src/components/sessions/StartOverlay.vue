<script setup lang="ts">
/**
 * Was über dem Terminal einer Session liegt, solange es noch kein Bild hat: die Schritte des Aufbaus
 * (`StartSteps.vue`) oder, ist der Neustart gesperrt, „Erneut verbinden“. Sie blenden aus, sobald das Bild steht.
 * Im Feld (`PaneTerminal.vue`) wie in der rechten Seitenleiste (`RightSidebarContent.vue`), damit beide beim Start
 * gleich zeigen, was geschieht.
 */
import type { Failure } from '../../../../shared/failure'
import type { Build } from '../../sessions/start-steps'
import SessionReconnect from './SessionReconnect.vue'
import StartSteps from './StartSteps.vue'

defineProps<{
  /** Die Schritte des Aufbaus, solange er läuft oder scheiterte. */
  build: Build | undefined
  /** Name der Übergänge für die Schritte (`steps` oder `steps-switch`). */
  fade: string
  failure?: Failure | undefined
  takesKeys?: boolean
}>()
const emit = defineEmits<{
  retry: []
  confirm: []
  anyway: []
  run: []
  cancel: []
  key: [event: KeyboardEvent]
}>()
</script>

<template>
  <Transition :name="fade">
    <SessionReconnect v-if="build?.restartBlocked" @retry="emit('retry')" />
    <StartSteps
      v-else-if="build"
      :build="build"
      :failure="failure"
      :takes-keys="takesKeys"
      @retry="emit('retry')"
      @confirm="emit('confirm')"
      @anyway="emit('anyway')"
      @run="emit('run')"
      @cancel="emit('cancel')"
      @key="(event) => emit('key', event)"
    />
  </Transition>
</template>

<style scoped>
.steps-leave-active {
  transition: opacity 120ms ease-out;
}

.steps-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .steps-leave-active {
    transition: none;
  }
}
</style>
