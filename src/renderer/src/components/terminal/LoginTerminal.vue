<script setup lang="ts">
import { useLoginTerminal, type LoginTerminalProps } from '../../composables/use-login-terminal'
import type { LoginOutcome } from '../../settings/accounts'
import TerminalView from './TerminalView.vue'

/**
 * Das Terminal zum An- und Abmelden eines Kontos (mehrere-konten/07); die Hülle um `TerminalView`, der Ablauf in
 * `useLoginTerminal`. Es füllt die Breite seines Orts und gehört keiner Session. `ended` kommt einmal, mit dem Ende des
 * Befehls oder dem Grund, warum keiner startete.
 */
const props = defineProps<LoginTerminalProps>()
const emit = defineEmits<{ ended: [outcome: LoginOutcome] }>()
const view = useLoginTerminal(props, (outcome) => emit('ended', outcome))
</script>

<template>
  <div class="login-terminal">
    <TerminalView class="host" :view="view" />
  </div>
</template>

<style scoped>
.login-terminal {
  position: relative;
  height: 16em;
  background: var(--base);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow: hidden;
}

.host {
  position: absolute;
  inset: 12px;
  overflow: hidden;
}
</style>
