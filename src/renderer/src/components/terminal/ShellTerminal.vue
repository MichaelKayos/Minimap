<script setup lang="ts">
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { WebglAddon } from '@xterm/addon-webgl'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { nextTick, onMounted, onUnmounted, useTemplateRef, watch } from 'vue'
import { outputAcks } from '../../../../shared/terminal/output-flow'
import { terminalNotice } from '../../../../shared/terminal-notice'
import { api } from '../../app/api'
import { useDomEvent } from '../../composables/use-dom-event'
import { m } from '../../composables/use-i18n'
import { loadTerminalFont } from '../../composables/use-terminal-font'
import { reportError } from '../../errors/report-error'
import { useDialogsStore } from '../../stores/dialogs'
import { useDragStore } from '../../stores/drag'
import { useShellsStore } from '../../stores/shells'
import { useViewStore } from '../../stores/view'
import { pasteStepOf } from '../../terminal/clipboard-paste'
import { keyInputOf, terminalKeysFor, type TerminalAction } from '../../terminal/terminal-keys'
import { blinkFollowsMotion, terminalDrawingFor, terminalLookFor } from '../../terminal/terminal-look'
import { fitScheduler, resizeThrottle, terminalSizingFor } from '../../terminal/terminal-sizing'
import { titlePerFrame } from '../../terminal/shell-title'

/**
 * Das Terminal einer Shell (terminal/42): wie das einer Session zieht es
 * zwischen Kachel und Feld um und hat an beiden Orten dieselbe Größe; die
 * Kachel zeigt davon verkleinert die unteren Zeilen. Es startet die Shell
 * selbst (`shell.open`), sobald es seine Größe kennt, ohne Start-Schritte; bis
 * die erste Ausgabe kommt, steht dort kurz „Terminal wird verbunden“. Nach dem
 * Neuladen des Fensters öffnet es so die Shell, die weiterlief: Ihr Puffer kommt
 * als erste Ausgabe, bei einer beendeten danach ihr Ende (terminal/48).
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
  if (dialogs.open?.kind !== 'rename' && dialogs.open?.kind !== 'search' && !drag.pickerOpen) terminal.focus()
}

/** Strg+V, Strg+C mit Markierung, Umschalt+Enter und der Rechtsklick unter Windows und Linux, wie bei einer Session. */
async function perform(action: TerminalAction): Promise<void> {
  if (action.kind === 'send') return api.shell.write({ shellId: props.shellId, data: action.data })
  if (action.kind === 'copy') {
    void api.clipboard.writeText(terminal.getSelection())
    return terminal.clearSelection()
  }
  if (action.kind !== 'paste') return
  const step = pasteStepOf(await api.clipboard.readPaste(), undefined)
  if (step.kind === 'insert') terminal.paste(step.text)
}

function bindKeys(found: NonNullable<typeof keys>, element: HTMLElement): void {
  terminal.attachCustomKeyEventHandler((event) => {
    const action = found.keyActionOf(keyInputOf(event), terminal.hasSelection())
    if (action.kind === 'pass') return true
    // Ohne `preventDefault`: Das Menü bekommt die Taste noch.
    if (action.kind === 'menu') return false
    event.preventDefault()
    void perform(action)
    return false
  })
  const menu = (event: MouseEvent): void => {
    if (!props.fullscreen) return
    event.preventDefault()
    void perform(found.mouseActionOf(terminal.hasSelection()))
  }
  element.addEventListener('contextmenu', menu)
  cleanups.push(() => element.removeEventListener('contextmenu', menu))
}

/**
 * Hört auf Ausgabe und Ende, bevor die Shell startet. Was xterm gezeichnet hat,
 * bestätigt es dem Hauptprozess (Flusskontrolle, `output-flow.ts`): Bei
 * Ausgabe ohne Ende staut sich so nichts, und ^C kommt sofort an. Im
 * verborgenen Fenster schon beim Empfang: Ein Build im minimierten Fenster
 * läuft so schnell wie im sichtbaren.
 */
let acks: ReturnType<typeof outputAcks> | undefined
useDomEvent('document', 'visibilitychange', () => {
  if (document.visibilityState === 'hidden') acks?.hidden()
})

function listen(): void {
  const { shellId } = props
  const flow = outputAcks((chars) => api.shell.ack({ shellId, chars }))
  acks = flow
  cleanups.push(
    api.shell.onData(shellId, ({ data }) => {
      shells.connected(shellId)
      terminal.write(data, flow.received(data.length, document.visibilityState !== 'hidden'))
    }),
    api.shell.onExit(shellId, ({ exit }) => {
      // Ging es nicht wie gewohnt zu Ende, steht der Grund im Terminal, in der Sprache der App.
      const notice = terminalNotice(exit, m().failures.terminal)
      if (notice) terminal.write(notice)
      // Mit Code 0 gehen Kachel und Feld, sonst bleibt die letzte Ausgabe lesbar (terminal/43).
      shells.exited(shellId, exit)
    })
  )
}

/** Der Titel aus OSC 0/2, höchstens einmal je Bild (terminal/47). */
function followTitle(): void {
  const titles = titlePerFrame((title) => shells.retitled(props.shellId, title), requestAnimationFrame)
  const changed = terminal.onTitleChange((title) => titles.push(title))
  cleanups.push(
    () => changed.dispose(),
    () => titles.dispose()
  )
}

async function start(): Promise<void> {
  listen()
  followTitle()
  const input = terminal.onData((data) => api.shell.write({ shellId: props.shellId, data }))
  const resize = terminal.onResize((size) => resizes.request(size))
  cleanups.push(
    () => input.dispose(),
    () => resize.dispose()
  )
  try {
    const folder = shells.byId(props.shellId)?.startIn
    const size = { cols: terminal.cols, rows: terminal.rows }
    const result = await api.shell.open({ shellId: props.shellId, size, ...(folder ? { folder } : {}) })
    if (!unmounted) shells.opened(props.shellId, result)
  } catch (error) {
    reportError('Shell öffnen', error)
    if (!unmounted) shells.ended(props.shellId, { kind: 'start-failed' })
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
    () => dialogs.open,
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
    <div class="pane shell-terminal terminal-surface" :class="{ preview: !fullscreen }" :inert="!fullscreen">
      <div ref="host" class="host terminal-host"></div>
      <p v-if="!shells.byId(shellId)?.connected" class="connecting" role="status">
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
