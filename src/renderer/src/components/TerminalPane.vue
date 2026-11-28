<script setup lang="ts">
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { WebglAddon } from '@xterm/addon-webgl'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useTerminalsStore } from '../stores/terminals'

/** Das Terminal einer Session. Es bleibt bestehen, auch wenn es nicht zu sehen ist. */
const props = defineProps<{ sessionId: string; visible: boolean }>()
const store = useTerminalsStore()
const host = ref<HTMLElement>()

/** Der Hauptprozess lässt nur den Browser öffnen, kein Fenster der App. */
function openLink(_event: MouseEvent, uri: string): void {
  window.open(uri)
}

const terminal = new Terminal({
  fontFamily: 'Menlo, monospace',
  fontSize: 13,
  theme: { background: '#1e1e1e' },
  // Claude Code nutzt die Maus selbst. Mit Option lässt sich trotzdem markieren.
  macOptionClickForcesSelection: true,
  // Für Links, die das Programm selbst als Link ausgibt.
  linkHandler: { activate: openLink }
})
const fitAddon = new FitAddon()
const cleanups: (() => void)[] = []

let unmounted = false

/** Passt die Zeichenzahl an. Unsichtbar hat das Terminal keine Größe. */
function fit(): void {
  if (host.value?.clientWidth && host.value.clientHeight) fitAddon.fit()
}

function useWebgl(): void {
  try {
    const webgl = new WebglAddon()
    // Der Browser kann den Kontext entziehen. Dann zeichnet xterm.js ohne WebGL.
    webgl.onContextLoss(() => webgl.dispose())
    terminal.loadAddon(webgl)
  } catch (error) {
    console.error('Terminal ohne WebGL:', error)
  }
}

async function attach(): Promise<void> {
  const { sessionId } = props
  cleanups.push(
    window.minimap.onTerminalData((output) => {
      if (output.sessionId === sessionId) terminal.write(output.data)
    }),
    window.minimap.onTerminalExit((exit) => {
      if (exit.sessionId !== sessionId || exit.exitCode === 0) return
      // Ganz unten in einer neuen Zeile: Sonst stünde die Meldung mitten im Bild.
      const toNewLine = '\x1b[0m\x1b[999;1H\r\n'
      terminal.write(`${toNewLine}„claude attach“ wurde beendet (Code ${exit.exitCode}).`)
    })
  )
  try {
    await window.minimap.attachTerminal(sessionId, { cols: terminal.cols, rows: terminal.rows })
  } catch (error) {
    terminal.write(`Öffnen nicht möglich: ${String(error)}\r\n`)
    store.fail(sessionId)
  }
}

/** Größe und Tastatur für das Terminal, das jetzt zu sehen ist. */
function activate(): void {
  if (!props.visible) return terminal.blur()
  fit()
  terminal.focus()
}

onMounted(async () => {
  // Erst danach gilt auch das `v-show` um das Terminal herum.
  await nextTick()
  if (unmounted) return
  const element = host.value!
  terminal.loadAddon(fitAddon)
  terminal.loadAddon(new WebLinksAddon(openLink))
  terminal.open(element)
  useWebgl()
  activate()
  terminal.onData((data) => window.minimap.writeTerminal(props.sessionId, data))
  terminal.onResize(({ cols, rows }) =>
    window.minimap.resizeTerminal(props.sessionId, { cols, rows })
  )
  const observer = new ResizeObserver(fit)
  observer.observe(element)
  cleanups.push(() => observer.disconnect())
  void attach()
})

watch(
  () => props.visible,
  async () => {
    await nextTick()
    activate()
  }
)

onUnmounted(() => {
  unmounted = true
  cleanups.forEach((cleanup) => cleanup())
  terminal.dispose()
})
</script>

<template>
  <div class="pane">
    <div ref="host" class="host"></div>
  </div>
</template>

<style scoped>
.pane {
  position: absolute;
  inset: 0;
  padding: 6px 0 4px 8px;
}

.host {
  width: 100%;
  height: 100%;
  overflow: hidden;
}
</style>
