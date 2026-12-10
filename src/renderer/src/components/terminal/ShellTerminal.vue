<script setup lang="ts">
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { WebglAddon } from '@xterm/addon-webgl'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { nextTick, onMounted, onUnmounted, useTemplateRef, watch } from 'vue'
import { terminalNotice } from '../../../../shared/terminal-notice'
import { api } from '../../app/api'
import { m } from '../../composables/use-i18n'
import { loadTerminalFont } from '../../composables/use-terminal-font'
import { reportError } from '../../shell/report-error'
import { useDialogsStore } from '../../stores/dialogs'
import { useDragStore } from '../../stores/drag'
import { useShellsStore } from '../../stores/shells'
import { useViewStore } from '../../stores/view'
import { pasteStepOf } from '../../terminal/clipboard-paste'
import { keyInputOf, terminalKeysFor } from '../../terminal/terminal-keys'
import { blinkFollowsMotion, terminalDrawingFor, terminalLookFor } from '../../terminal/terminal-look'
import { fitScheduler, resizeThrottle, terminalSizingFor } from '../../terminal/terminal-sizing'

/**
 * Das Terminal einer Shell (terminal/42): wie das einer Session zieht es
 * zwischen Kachel und Feld um und hat an beiden Orten dieselbe Größe; die
 * Kachel zeigt davon verkleinert die unteren Zeilen. Es startet die Shell
 * selbst (`shell.open`), sobald es seine Größe kennt, ohne Start-Schritte; bis
 * die erste Ausgabe kommt, steht dort kurz „Terminal wird verbunden“.
 */
const props = defineProps<{
  shellId: string
  /** In einem Feld, also bedienbar. */
  fullscreen: boolean
  /** Wohin das Terminal gehört. Ohne Ziel bleibt es unsichtbar, wo es ist. */
  target?: HTMLElement | undefined
}>()

const shells = useShellsStore()
const view = useViewStore()
const dialogs = useDialogsStore()
const drag = useDragStore()
const host = useTemplateRef('host')

const terminal = new Terminal(terminalLookFor(api.host))
const fitAddon = new FitAddon()
/** Kopieren und Einfügen mit Strg unter Windows und Linux, wie im Terminal einer Session. */
const keys = terminalKeysFor(api.host)
/** Mit WebGL oder im DOM, wie die Terminals der Sessions (ADR 0003, `terminal-look.ts`). */
const drawing = terminalDrawingFor(api.host)
const sizing = terminalSizingFor(api.host)
const cleanups: (() => void)[] = [blinkFollowsMotion(terminal)]
let unmounted = false
let webgl: WebglAddon | undefined

/** Passt die Zeichenzahl an; ohne Platz gibt es nichts zu rechnen. */
function fit(): void {
  if (host.value?.clientWidth && host.value.clientHeight) fitAddon.fit()
}
const fits = fitScheduler(fit, sizing)
/** Neue Größen gehen gebremst an die PTY, wie bei den Sessions. */
const resizes = resizeThrottle((size) => api.shell.resize({ shellId: props.shellId, size }), sizing.resizeIntervalMs)

/**
 * WebGL wie bei den Terminals der Sessions, auch auf der Kachel, soweit der
 * Browser Kontexte hergibt; verliert es einen, zeichnet es bis zum nächsten
 * Feld im DOM (ADR 0003).
 */
function drawWithWebgl(): void {
  if (webgl || !drawing.webgl) return
  const addon = new WebglAddon()
  addon.onContextLoss(() => {
    addon.dispose()
    if (webgl === addon) webgl = undefined
  })
  try {
    terminal.loadAddon(addon)
    webgl = addon
  } catch (error) {
    reportError('Shell ohne WebGL', error)
  }
}

/** Die Tastatur nur im aktiven Feld; ein Dialog oder die Suche behält sie. */
function activate(): void {
  if (!props.fullscreen) return terminal.blur()
  drawWithWebgl()
  fit()
  if (!shells.hasKeys(props.shellId)) return terminal.blur()
  if (props.target?.closest('.shell-pane')?.contains(document.activeElement)) return
  if (document.activeElement?.closest('#sidebar-panel-sessions .search-field')) return
  if (!dialogs.renameId && !dialogs.searchOpen && !drag.pickerOpen) terminal.focus()
}

/** Strg+V, Strg+C mit Markierung und der Rechtsklick unter Windows und Linux. */
async function perform(kind: 'copy' | 'paste'): Promise<void> {
  if (kind === 'copy') {
    void api.clipboard.writeText(terminal.getSelection())
    terminal.clearSelection()
    return
  }
  const step = pasteStepOf(await api.clipboard.readPaste(), undefined)
  if (step.kind === 'insert') terminal.paste(step.text)
}

function bindKeys(found: NonNullable<typeof keys>, element: HTMLElement): void {
  terminal.attachCustomKeyEventHandler((event) => {
    const action = found.keyActionOf(keyInputOf(event), terminal.hasSelection())
    if (action.kind === 'menu') return false
    if (action.kind !== 'copy' && action.kind !== 'paste' && action.kind !== 'ignore') return true
    event.preventDefault()
    if (action.kind !== 'ignore') void perform(action.kind)
    return false
  })
  const menu = (event: MouseEvent): void => {
    if (!props.fullscreen) return
    event.preventDefault()
    void perform(terminal.hasSelection() ? 'copy' : 'paste')
  }
  element.addEventListener('contextmenu', menu)
  cleanups.push(() => element.removeEventListener('contextmenu', menu))
}

/** Hört auf Ausgabe und Ende, bevor die Shell startet. */
function listen(): void {
  const { shellId } = props
  cleanups.push(
    api.shell.onData(shellId, ({ data }) => {
      shells.connected(shellId)
      terminal.write(data)
    }),
    api.shell.onExit(shellId, ({ exit }) => {
      // Ging es nicht wie gewohnt zu Ende, steht der Grund im Terminal, in der Sprache der App.
      const notice = terminalNotice(exit, m().failures.terminal)
      if (notice) terminal.write(notice)
      shells.ended(shellId)
    })
  )
}

async function start(): Promise<void> {
  listen()
  const input = terminal.onData((data) => api.shell.write({ shellId: props.shellId, data }))
  const resize = terminal.onResize((size) => resizes.request(size))
  cleanups.push(
    () => input.dispose(),
    () => resize.dispose()
  )
  try {
    const result = await api.shell.open({ shellId: props.shellId, size: { cols: terminal.cols, rows: terminal.rows } })
    if (!unmounted) shells.opened(props.shellId, result)
  } catch (error) {
    reportError('Shell öffnen', error)
    if (!unmounted) shells.ended(props.shellId)
  }
}

onMounted(async () => {
  // Erst danach ist das Terminal an seinem Ziel.
  await nextTick()
  // Die Zeichenbreite misst xterm.js beim Öffnen.
  await loadTerminalFont(drawing.font)
  if (unmounted) return
  const element = host.value!
  terminal.loadAddon(fitAddon)
  terminal.loadAddon(new WebLinksAddon((_event, url) => api.app.openExternal({ url })))
  terminal.open(element)
  if (__MINIMAP_E2E__) Object.assign(element, { minimapTerminal: terminal })
  drawWithWebgl()
  fit()
  activate()
  if (keys) bindKeys(keys, element)
  const observer = new ResizeObserver(() => fits.request(props.fullscreen))
  observer.observe(element)
  cleanups.push(() => {
    observer.disconnect()
    fits.dispose()
    resizes.dispose()
  })
  await start()
})

// Ein Umzug im Dokument nimmt den Fokus mit, darum auch beim Ziel.
watch(
  [
    () => props.fullscreen,
    () => props.target,
    () => shells.hasKeys(props.shellId),
    () => dialogs.renameId,
    () => dialogs.searchOpen,
    () => drag.pickerOpen,
    () => view.activePane
  ],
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
  <Teleport :to="target" :disabled="!target">
    <div class="pane shell-terminal" :class="{ preview: !fullscreen }" :inert="!fullscreen">
      <div ref="host" class="host"></div>
      <p v-if="!shells.byId(shellId)?.connected" class="connecting" role="status">
        {{ m().environment.shell.connecting }}
      </p>
    </div>
  </Teleport>
</template>

<style scoped>
.pane {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

/* Wie im Terminal einer Session (TerminalPane.vue): Abstand zum Rahmen, die Ebenen von xterm.js unter sich. */
.host {
  position: absolute;
  inset: 12px;
  overflow: hidden;
  isolation: isolate;
}

.connecting {
  position: absolute;
  top: 12px;
  left: 12px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  pointer-events: none;
}

/*
 * Die Kachel zeigt einen Ausschnitt eines Terminals in Feldgröße, unten links
 * bündig, wie bei den Sessions: So haben alle Kacheln dieselbe Spaltenzahl.
 */
.preview {
  pointer-events: none;
}

.preview .host {
  top: auto;
  right: auto;
  bottom: 4px;
  left: 4px;
  width: calc(100cqw - var(--terminal-frame-inset, 40px));
  height: calc(100cqh - var(--header-height) - var(--terminal-frame-inset, 40px));
  transform: scale(0.64);
  transform-origin: left bottom;
}
</style>
