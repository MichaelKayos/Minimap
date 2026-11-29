<script setup lang="ts">
import { FitAddon } from '@xterm/addon-fit'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { onMounted, onUnmounted, useTemplateRef, watch } from 'vue'
import { terminalLook } from '../terminal-look'

/**
 * Das Vollbild einer neuen Session, solange sie keine ID hat: während des
 * Starts und, wenn er scheitert, mit der Meldung.
 */
const props = defineProps<{ failure?: string }>()
defineEmits<{ back: []; retry: [] }>()

const host = useTemplateRef('host')
const terminal = new Terminal({
  ...terminalLook,
  // Nur Anzeige. Die Meldung trennt ihre Zeilen ohne Wagenrücklauf.
  disableStdin: true,
  convertEol: true,
  // Ohne laufendes Programm gibt es keine Eingabe.
  cursorInactiveStyle: 'none'
})
const fitAddon = new FitAddon()
let observer: ResizeObserver | undefined

function show(): void {
  terminal.reset()
  // Ohne Cursor.
  terminal.write('\x1b[?25l')
  terminal.write(
    props.failure === undefined
      ? 'Neue Session wird gestartet …'
      : `Die neue Session ließ sich nicht starten.\n\n${props.failure}`
  )
}

onMounted(() => {
  terminal.loadAddon(fitAddon)
  terminal.open(host.value!)
  // Erst in voller Größe, sonst bricht die Meldung falsch um.
  fitAddon.fit()
  show()
  observer = new ResizeObserver(() => fitAddon.fit())
  observer.observe(host.value!)
})

watch(() => props.failure, show)

onUnmounted(() => {
  observer?.disconnect()
  terminal.dispose()
})
</script>

<template>
  <div class="new-session-view">
    <header class="bar">
      <button type="button" class="button" title="Zurück zum Raster" @click="$emit('back')">
        ◀ Raster
      </button>
      <h1 class="title">Neue Session</h1>
      <button v-if="failure !== undefined" type="button" class="button" @click="$emit('retry')">
        Erneut versuchen
      </button>
    </header>
    <div class="stage">
      <div ref="host" class="host"></div>
    </div>
  </div>
</template>

<style scoped>
.new-session-view {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* Wie die Kopfzeile einer Session, aber ohne Status. */
.bar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 14px;
  height: var(--header-height);
  box-sizing: border-box;
  padding: 0 12px;
  background: #252526;
  border-top: 4px solid #3c3c3c;
}

.title {
  margin: 0;
  font-size: 14px;
}

.stage {
  position: relative;
  flex: 1;
  min-height: 0;
}

.host {
  position: absolute;
  inset: 6px 0 4px 8px;
  overflow: hidden;
}
</style>
