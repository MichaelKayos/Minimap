<script setup lang="ts">
import { FitAddon } from '@xterm/addon-fit'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import type { StartSessionFailure } from '../../../shared/session'
import { terminalLook } from '../terminal-look'

/**
 * Das Vollbild einer neuen Session, solange sie keine ID hat: während des
 * Starts und, wenn er scheitert, mit der Meldung.
 */
const props = defineProps<{ failure?: StartSessionFailure }>()
defineEmits<{ back: []; retry: [] }>()

const host = useTemplateRef('host')
const copyStatus = ref('')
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
      : `Die neue Session ließ sich nicht starten.\n\n${props.failure.failure}`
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

watch(() => props.failure, () => {
  copyStatus.value = ''
  show()
})

async function copyCommand(command: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(command)
    copyStatus.value = 'Befehl kopiert.'
  } catch {
    copyStatus.value = 'Du kannst den Befehl unten markieren und kopieren.'
  }
}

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
    <section v-if="failure?.workspaceTrustCommand" class="workspace-trust" aria-labelledby="trust-title">
      <h2 id="trust-title">Ordner in Claude Code bestätigen</h2>
      <p>Öffne ein Terminal (unter Windows PowerShell) und führe den Befehl aus.</p>
      <pre><code>{{ failure.workspaceTrustCommand }}</code></pre>
      <button type="button" class="button" @click="copyCommand(failure.workspaceTrustCommand)">
        Befehl kopieren
      </button>
      <p v-if="copyStatus" role="status">{{ copyStatus }}</p>
      <p>Bestätige den Ordner in Claude Code, wenn du ihm vertraust. Klicke danach auf „Erneut versuchen“.</p>
    </section>
    <div v-show="!failure?.workspaceTrustCommand" class="stage">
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

.workspace-trust pre {
  padding: 10px;
  background: #252526;
  white-space: pre-wrap;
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
