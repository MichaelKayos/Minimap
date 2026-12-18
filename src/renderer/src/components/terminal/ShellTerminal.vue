<script setup lang="ts">
import { m } from '../../composables/use-i18n'
import { useShellTerminal, type ShellTerminalProps } from '../../composables/use-shell-terminal'
import TerminalView from './TerminalView.vue'

/**
 * Das Terminal einer Shell (terminal/42): die Hülle um `TerminalView`
 * (terminal/79); den Ablauf (Shell öffnen, Wiedergabe, Titel, Ziehen) hält
 * `useShellTerminal`. Bis die erste Ausgabe kommt, steht dort kurz „Terminal
 * wird verbunden“.
 */
const props = withDefaults(
  defineProps<ShellTerminalProps>(),
  // Ohne Angabe gilt die Tastatur des Hauptbereichs. Vue machte ein fehlendes Boolean sonst zu
  // `false`, und das Terminal bekäme nie die Tastatur.
  { sidebarActive: undefined }
)
const { view, dragOverShell, connected } = useShellTerminal(props)
</script>

<template>
  <Teleport :to="target" :disabled="!target">
    <div
      class="pane shell-terminal terminal-surface"
      :class="{ preview: !fullscreen, 'drop-ready': dragOverShell }"
      :inert="!fullscreen"
    >
      <TerminalView class="host terminal-host" :view="view" />
      <p v-if="!connected" class="connecting" role="status">
        {{ m().environment.shell.connecting }}
      </p>
    </div>
  </Teleport>
</template>

<style scoped>
/* Lage, Abstand und Vorschau in der Kachel wie bei einer Session: `.terminal-surface` in styles/components.css. */
.connecting {
  position: absolute;
  top: 12px;
  left: 12px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  pointer-events: none;
}
</style>
