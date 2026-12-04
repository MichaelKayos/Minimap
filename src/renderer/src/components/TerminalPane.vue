<script setup lang="ts">
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { WebglAddon } from '@xterm/addon-webgl'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { api } from '../app/api'
import { droppedMention, isFileDrag } from '../file-drag'
import { useTerminalsStore } from '../stores/terminals'
import { terminalLookFor } from '../terminal-look'
import { keyInputOf, PASTE_IMAGE, terminalKeysFor, type TerminalAction } from '../terminal-keys'
import { screenOf } from '../terminal-screen'
import LoadingNotice from './LoadingNotice.vue'

/**
 * Das Terminal einer Session. Dasselbe Terminal zieht zwischen Kachel und
 * Vollbild um und hat an beiden Orten dieselbe, volle Größe. Die Kachel zeigt
 * davon verkleinert die unteren Zeilen und lässt nur zusehen.
 */
const props = defineProps<{
  sessionId: string
  /** Im Vollbild, also bedienbar. */
  fullscreen: boolean
  /** Wohin das Terminal gehört. Ohne Ziel bleibt es unsichtbar, wo es ist. */
  target?: HTMLElement | undefined
}>()
const store = useTerminalsStore()
const host = ref<HTMLElement>()
const dragOverTerminal = ref(false)

/** Der Hauptprozess lässt nur den Browser öffnen, kein Fenster der App. */
function openLink(_event: MouseEvent, uri: string): void {
  window.open(uri)
}

const terminal = new Terminal({
  ...terminalLookFor(window.minimap.host),
  // Claude Code nutzt die Maus selbst. Mit Option lässt sich trotzdem markieren.
  macOptionClickForcesSelection: true,
  // Für Links, die das Programm selbst als Link ausgibt.
  linkHandler: { activate: openLink }
})
const fitAddon = new FitAddon()
/** Eigene Tasten für Einfügen, Kopieren und Umschalt+Enter. Nur unter Windows. */
const keys = terminalKeysFor(api.host)
const cleanups: (() => void)[] = []

/** Ganz unten in einer neuen Zeile: Die Kachel zeigt nur die unteren Zeilen. */
const toBottomLine = '\x1b[0m\x1b[999;1H\r\n'

let unmounted = false
/**
 * Wie weit `claude attach` ist. Bis zur ersten Ausgabe läuft noch die
 * Login-Shell. `ended`: Es ist zu Ende oder gar nicht erst entstanden.
 */
const attachState = ref<'starting' | 'running' | 'ended'>('starting')

function setAttachState(state: typeof attachState.value): void {
  attachState.value = state
  syncInsertable()
}

/**
 * Meldet dem Store, ob dieses Terminal Eingaben annimmt, auch für „In Session
 * einfügen“ im Rechtsklick-Menü des Baums. Das gilt wie beim Ziehen nur im
 * Vollbild und solange `claude attach` läuft.
 */
function syncInsertable(): void {
  const takesInput = !unmounted && props.fullscreen && attachState.value === 'running'
  if (takesInput) store.setInsertable(props.sessionId, paste)
  else store.clearInsertable(props.sessionId, paste)
}

/** Fügt den Text ein wie aus der Zwischenablage, danach hat das Terminal die Tastatur. */
function paste(text: string): void {
  terminal.paste(text)
  terminal.focus()
}
let webgl: WebglAddon | undefined

/** Was eine Taste oder ein Rechtsklick auslöst (`terminal-keys.ts`). */
async function perform(action: TerminalAction): Promise<void> {
  const { sessionId } = props
  if (action.kind === 'copy') {
    api.clipboard.writeText(terminal.getSelection())
    terminal.clearSelection()
  } else if (action.kind === 'send') {
    api.terminal.write({ sessionId, data: action.data })
  } else if (action.kind === 'paste') {
    const text = await api.clipboard.readText()
    if (text) paste(text)
    // Nur ein Bild: Claude Code liest es mit Alt+V selbst aus der Zwischenablage.
    else if (await api.clipboard.hasImage()) api.terminal.write({ sessionId, data: PASTE_IMAGE })
  }
}

/** Rechtsklick nur im bedienbaren Terminal. */
function contextMenu(event: MouseEvent): void {
  if (!keys || !props.fullscreen || attachState.value !== 'running') return
  event.preventDefault()
  void perform(keys.mouseActionOf(terminal.hasSelection()))
}

/** Passt die Zeichenzahl an. Ohne Größe gäbe es nichts zu rechnen. */
function fit(): void {
  if (host.value?.clientWidth && host.value.clientHeight) fitAddon.fit()
}

/** Beim Ziehen am Teiler höchstens so oft eine neue Größe für die PTY. */
const fitWhileMovingMs = 100
let fitTimer: ReturnType<typeof setTimeout> | undefined
/** Die Größe änderte sich beim Ziehen am Teiler. Nur dann muss es beim Loslassen passen. */
let resizedWhileMoving = false

/** Die Größe änderte sich. Beim Ziehen am Teiler erst etwas später, sonst gleich. */
function resized(): void {
  if (!store.dividerMoving) return fit()
  resizedWhileMoving = true
  fitTimer ??= setTimeout(() => {
    fitTimer = undefined
    fit()
  }, fitWhileMovingMs)
}

// Nach dem Loslassen stimmt die Größe sofort.
watch(
  () => store.dividerMoving,
  (moving) => {
    if (moving || !resizedWhileMoving) return
    resizedWhileMoving = false
    clearTimeout(fitTimer)
    fitTimer = undefined
    fit()
  }
)

// Auch in der Kachel mit WebGL, soweit der Browser es zulässt: Ohne ist ein
// Zeichen etwas breiter, und das Terminal bekäme eine andere Spaltenzahl.
function useWebgl(): void {
  if (webgl) return
  try {
    const addon = new WebglAddon()
    // Der Browser erlaubt nur eine begrenzte Zahl an Kontexten und entzieht
    // dann alte. Bis zum nächsten Vollbild zeichnet xterm.js ohne WebGL.
    addon.onContextLoss(() => {
      addon.dispose()
      webgl = undefined
    })
    terminal.loadAddon(addon)
    webgl = addon
  } catch (error) {
    console.error('Terminal ohne WebGL:', error)
  }
}

async function attach(): Promise<void> {
  const { sessionId } = props
  cleanups.push(
    window.minimap.terminal.onData(sessionId, (output) => {
      if (attachState.value === 'starting') setAttachState('running')
      terminal.write(output.data)
    }),
    window.minimap.terminal.onReadScreen(sessionId, ({ requestId }) => {
      // Erst wenn alle Ausgabe von davor gezeichnet ist.
      terminal.write('', () => window.minimap.terminal.sendScreen({ requestId, screen: screenOf(terminal) }))
    }),
    window.minimap.terminal.onSessionExit(sessionId, (exit) => {
      setAttachState('ended')
      if (exit.exitCode === 0) return
      terminal.write(`${toBottomLine}„claude attach“ wurde beendet (Code ${exit.exitCode}).`)
    })
  )
  try {
    const size = { cols: terminal.cols, rows: terminal.rows }
    if (!(await window.minimap.terminal.attach({ sessionId, size }))) {
      await store.leaveToOtherWindow(sessionId)
    }
  } catch (error) {
    setAttachState('ended')
    terminal.write(`${toBottomLine}Öffnen nicht möglich: ${String(error)}`)
    store.fail(sessionId)
  }
}

/** Tastatur nur im Vollbild. */
function activate(): void {
  if (!props.fullscreen) return terminal.blur()
  useWebgl()
  fit()
  // In der geteilten Ansicht gehört die Tastatur nur der aktiven Hälfte.
  if (!store.hasKeys(props.sessionId)) return terminal.blur()
  // Wer per Tab in die Kopfzeile wechselt, behält den gewählten Knopf im Fokus.
  const pane = props.target?.closest('.fullscreen')
  if (pane?.contains(document.activeElement)) return
  if (!store.renameId && !store.searchOpen && !store.pickerOpen) terminal.focus()
}

/** Eine Datei aus dem Baum nimmt nur das bedienbare Terminal an. */
function takes(event: DragEvent): boolean {
  return props.fullscreen && attachState.value === 'running' && isFileDrag(event.dataTransfer)
}

/** Erst das Abfangen erlaubt das Loslassen. */
function dragOver(event: DragEvent): void {
  if (!takes(event)) return
  event.preventDefault()
  event.dataTransfer!.dropEffect = 'copy'
  dragOverTerminal.value = true
}

function dragLeave(event: DragEvent): void {
  const surface = event.currentTarget
  if (surface instanceof HTMLElement && event.relatedTarget instanceof Node &&
      surface.contains(event.relatedTarget)) return
  dragOverTerminal.value = false
}

/**
 * Fügt die Datei in die Eingabe der Session ein, ohne abzuschicken. Wie beim
 * Einfügen aus der Zwischenablage: So sieht claude den Text als Eingefügtes und
 * nicht als einzelne Tasten. Das Leerzeichen dahinter trennt, was folgt.
 */
function drop(event: DragEvent): void {
  dragOverTerminal.value = false
  if (!takes(event)) return
  event.preventDefault()
  const mention = droppedMention(event.dataTransfer)
  if (mention === undefined) return
  paste(`${mention} `)
}

onMounted(async () => {
  // Erst danach ist das Terminal an seinem Ziel.
  await nextTick()
  if (unmounted) return
  const element = host.value!
  terminal.loadAddon(fitAddon)
  terminal.loadAddon(new WebLinksAddon(openLink))
  terminal.open(element)
  if (__MINIMAP_E2E__) Object.assign(element, { minimapTerminal: terminal })
  useWebgl()
  fit()
  activate()
  terminal.onData((data) => window.minimap.terminal.write({ sessionId: props.sessionId, data }))
  if (keys) {
    terminal.attachCustomKeyEventHandler((event) => {
      const action = keys.keyActionOf(keyInputOf(event), terminal.hasSelection())
      if (action.kind === 'pass') return true
      // Sonst fügte auch der Browser ein, und das Menü bekäme die Taste.
      event.preventDefault()
      void perform(action)
      return false
    })
    element.addEventListener('contextmenu', contextMenu)
    cleanups.push(() => element.removeEventListener('contextmenu', contextMenu))
  }
  terminal.onResize(({ cols, rows }) =>
    window.minimap.terminal.resize({ sessionId: props.sessionId, size: { cols, rows } })
  )
  const observer = new ResizeObserver(resized)
  observer.observe(element)
  cleanups.push(() => {
    observer.disconnect()
    clearTimeout(fitTimer)
  })
  void attach()
})

// Ein Umzug im Dokument nimmt den Fokus mit, darum auch beim Ziel.
watch(
  // Bei Dialogen ändert sich, ob das Terminal Tastaturfokus übernehmen darf.
  [
    () => props.fullscreen,
    () => props.target,
    () => store.renameId,
    () => store.searchOpen,
    () => store.pickerOpen,
    () => store.hasKeys(props.sessionId)
  ],
  async () => {
    await nextTick()
    activate()
  }
)

// Außerhalb des Vollbilds nimmt das Terminal nichts an.
watch(() => props.fullscreen, syncInsertable)
watch(() => store.dragging, (dragging) => {
  if (!dragging) dragOverTerminal.value = false
})

onUnmounted(() => {
  unmounted = true
  syncInsertable()
  cleanups.forEach((cleanup) => cleanup())
  terminal.dispose()
})
</script>

<template>
  <Teleport :to="target" :disabled="!target">
    <div
      class="pane"
      :class="{ preview: !fullscreen, 'drop-ready': dragOverTerminal }"
      :inert="!fullscreen"
      @dragover="dragOver"
      @dragleave="dragLeave"
      @drop="drop"
    >
      <div ref="host" class="host"></div>
      <LoadingNotice v-if="attachState === 'starting'" class="connection-status"
        label="Terminal wird verbunden …" />
    </div>
  </Teleport>
</template>

<style scoped>
.pane {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

/* Abstand zum Rahmen. Die Kachel rechnet ihn in --terminal-frame-inset mit. */
.host {
  position: absolute;
  inset: 12px;
  overflow: hidden;
}

.connection-status {
  position: absolute;
  top: 8px;
  left: 10px;
  padding: 3px 6px;
  border-radius: 4px;
  background: var(--inset);
  pointer-events: none;
}

/* Aus 13px werden etwa 9px. Unten links bündig, der Rest ist abgeschnitten. */
.preview {
  pointer-events: none;
}

.preview .host {
  top: auto;
  right: auto;
  bottom: 4px;
  left: 6px;
  /* Die Kachel zeigt einen Ausschnitt eines Terminals in Vollbildgröße. */
  width: calc(100cqw - var(--terminal-frame-inset, 42px));
  height: calc(100cqh - var(--preview-toolbar-reserve, 0px) - var(--header-height) - var(--subagent-row-height) - var(--terminal-frame-inset, 42px));
  transform: scale(0.7);
  transform-origin: left bottom;
}
</style>
