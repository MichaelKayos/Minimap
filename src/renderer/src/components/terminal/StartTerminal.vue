<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef } from 'vue'
import type { TerminalSize } from '../../../../shared/terminal'
import { terminalNotice } from '../../../../shared/terminal-notice'
import { api } from '../../app/api'
import { m } from '../../composables/use-i18n'
import { useXterm } from '../../composables/use-xterm'
import { useTerminalIntent } from '../../composables/use-terminal-intent'
import { useOverlaysStore } from '../../stores/overlays'

/**
 * Das Terminal, in dem `claude --bg` beim Start einer neuen Session nach einer
 * Bestätigung fragt. Es zeigt nur diesen einen Aufruf. Verschwindet es, bricht
 * der Start ab: Claude Code hört dann ohne Session auf.
 */
const props = defineProps<{ requestId: number }>()
const emit = defineEmits<{ ready: [size: TerminalSize] }>()

const host = useTemplateRef('host')
const { terminal, open, fit } = useXterm(host)
const cleanups: (() => void)[] = []
const overlays = useOverlaysStore()
const focusIntent = useTerminalIntent([() => props.requestId, () => overlays.top?.id])

onMounted(async () => {
  const stillWanted = focusIntent(true)
  if (!(await open()) || !host.value) return
  fit()
  cleanups.push(
    api.newSession.onTerminalData(({ requestId, data }) => {
      if (requestId === props.requestId) terminal.write(data)
    }),
    // Ging es nicht wie gewohnt zu Ende, steht der Grund im Terminal, in der Sprache der App.
    api.newSession.onTerminalExit(({ requestId, exit }) => {
      const notice = requestId === props.requestId ? terminalNotice(exit, m().failures.terminal) : undefined
      if (notice) terminal.write(notice)
    })
  )
  const input = terminal.onData((data) => api.newSession.writeTerminal({ requestId: props.requestId, data }))
  const resize = terminal.onResize((size) => api.newSession.resizeTerminal({ requestId: props.requestId, size }))
  cleanups.push(
    () => input.dispose(),
    () => resize.dispose()
  )
  if (stillWanted() && !overlays.covered) terminal.focus()
  emit('ready', { cols: terminal.cols, rows: terminal.rows })
})

onUnmounted(() => {
  for (const cleanup of cleanups) cleanup()
  api.newSession.closeTerminal({ requestId: props.requestId })
})
</script>

<template>
  <!-- Liegt im Rahmen des Session-Terminals (EnvironmentView.vue), mit dem
       Innenabstand von TerminalPane.vue. Das Fit-Addon misst die volle Höhe von `.host`. -->
  <div class="start-terminal">
    <div ref="host" class="host" />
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
