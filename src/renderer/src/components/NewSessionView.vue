<script setup lang="ts">
import { FitAddon } from '@xterm/addon-fit'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import type { StartSessionFailure } from '../../../shared/session'
import { terminalLook } from '../terminal-look'

/**
 * Das Vollbild einer neuen Session, solange sie keine ID hat: während des
 * Starts und, wenn er scheitert, mit der Meldung.
 */
const props = defineProps<{ failure?: StartSessionFailure }>()
defineEmits<{ back: []; retry: [] }>()

const host = useTemplateRef('host')
const workspaceTrust = computed(() => props.failure?.workspaceTrust)
const trustVisible = ref(false)
const trustRunning = ref(false)
const terminal = new Terminal({
  ...terminalLook,
  // Während des Starts zeigt das Terminal nur Meldungen.
  disableStdin: true,
  convertEol: true,
  // Ohne laufendes Programm gibt es keine Eingabe.
  cursorInactiveStyle: 'none'
})
const fitAddon = new FitAddon()
const unsubscribe: (() => void)[] = []
let observer: ResizeObserver | undefined
let disposed = false

function fit(): void {
  if (host.value?.clientWidth && host.value.clientHeight) fitAddon.fit()
}

function show(): void {
  trustVisible.value = false
  trustRunning.value = false
  terminal.options.disableStdin = true
  terminal.options.convertEol = true
  terminal.reset()
  // Ohne Cursor.
  terminal.write('\x1b[?25l')
  terminal.write(
    props.failure === undefined
      ? 'Neue Session wird gestartet …'
      : `Die neue Session ließ sich nicht starten.\n\n${props.failure.failure}`
  )
}

onMounted(() => {
  terminal.loadAddon(fitAddon)
  terminal.open(host.value!)
  // Erst in voller Größe, sonst bricht die Meldung falsch um.
  fit()
  show()
  observer = new ResizeObserver(fit)
  observer.observe(host.value!)
  unsubscribe.push(
    window.minimap.onTerminalData(({ sessionId, data }) => {
      if (trustVisible.value && sessionId === workspaceTrust.value?.terminalId) terminal.write(data)
    }),
    window.minimap.onTerminalExit(({ sessionId, exitCode }) => {
      if (!trustVisible.value || sessionId !== workspaceTrust.value?.terminalId) return
      trustRunning.value = false
      terminal.options.disableStdin = true
      if (exitCode !== 0) terminal.writeln(`\r\nClaude Code wurde beendet (Code ${exitCode}).`)
    })
  )
  terminal.onData((data) => {
    if (trustRunning.value && workspaceTrust.value) {
      window.minimap.writeTerminal(workspaceTrust.value.terminalId, data)
    }
  })
  terminal.onResize((size) => {
    if (trustRunning.value && workspaceTrust.value) {
      window.minimap.resizeTerminal(workspaceTrust.value.terminalId, size)
    }
  })
})

watch(() => props.failure, show)

async function openWorkspaceTrust(): Promise<void> {
  const request = workspaceTrust.value
  if (!request || trustRunning.value) return
  trustVisible.value = true
  trustRunning.value = true
  await nextTick()
  if (disposed || workspaceTrust.value !== request) return
  terminal.reset()
  terminal.options.disableStdin = false
  terminal.options.convertEol = false
  fit()
  terminal.focus()
  try {
    await window.minimap.openWorkspaceTrust({ cols: terminal.cols, rows: terminal.rows })
  } catch (error) {
    if (disposed || workspaceTrust.value !== request) return
    trustRunning.value = false
    terminal.options.disableStdin = true
    terminal.writeln(`Vertrauensabfrage konnte nicht geöffnet werden.\r\n${String(error)}`)
  }
}

onUnmounted(() => {
  disposed = true
  observer?.disconnect()
  for (const stop of unsubscribe) stop()
  if (workspaceTrust.value) void window.minimap.closeWorkspaceTrust().catch(console.error)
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
    <section v-if="workspaceTrust" class="workspace-trust" aria-labelledby="trust-title">
      <h2 id="trust-title">Ordner in Claude Code bestätigen</h2>
      <p><code>{{ workspaceTrust.directory }}</code></p>
      <button v-if="!trustRunning" type="button" class="button" @click="openWorkspaceTrust()">
        Claude-Vertrauensabfrage öffnen
      </button>
      <p>Bestätige den Ordner im Terminal, wenn du ihm vertraust. Klicke danach auf „Erneut versuchen“.</p>
    </section>
    <div v-show="!workspaceTrust || trustVisible" class="stage">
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

.workspace-trust {
  padding: 16px;
  overflow: auto;
}

.workspace-trust h2 {
  margin-top: 0;
  font-size: 16px;
}

.workspace-trust code {
  overflow-wrap: anywhere;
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
