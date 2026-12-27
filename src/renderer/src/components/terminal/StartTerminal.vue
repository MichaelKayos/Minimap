<script setup lang="ts">
import type { StartScreen } from '../../../../shared/terminal'
import { useStartTerminal } from '../../composables/use-start-terminal'
import TerminalView from './TerminalView.vue'

/**
 * Das Terminal, in dem `claude --bg` beim Start einer neuen Session nach einer
 * Bestätigung fragt; die Hülle um `TerminalView` (terminal/79), der Ablauf in
 * `useStartTerminal`.
 */
const props = defineProps<{ requestId: number }>()
const emit = defineEmits<{ ready: [screen: StartScreen] }>()
const view = useStartTerminal(
  () => props.requestId,
  (screen) => emit('ready', screen)
)
</script>

<template>
  <!-- Liegt im Rahmen des Session-Terminals (EnvironmentView.vue), mit dem
       Innenabstand von TerminalPane.vue. Das Fit-Addon misst die volle Höhe von `.host`. -->
  <div class="start-terminal">
    <TerminalView class="host" :view="view" />
  </div>
</template>

<style scoped>
.start-terminal {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: var(--base);
  overflow: hidden;
}

.host {
  position: absolute;
  inset: 12px;
  overflow: hidden;
}
</style>
