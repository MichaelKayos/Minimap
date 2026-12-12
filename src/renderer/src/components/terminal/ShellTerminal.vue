<script setup lang="ts">
import { WebLinksAddon } from '@xterm/addon-web-links'
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { outputAcks } from '../../../../shared/terminal/output-flow'
import { terminalNotice } from '../../../../shared/terminal-notice'
import { api } from '../../app/api'
import { useDomEvent } from '../../composables/use-dom-event'
import { m } from '../../composables/use-i18n'
import { useXterm } from '../../composables/use-xterm'
import { holdsFocus, useTerminalFocus } from '../../composables/use-terminal-intent'
import { reportError } from '../../errors/report-error'
import { droppedEntry, shellTakesDrop } from '../../explorer/file-drag'
import { useDialogsStore } from '../../stores/dialogs'
import { useDragStore } from '../../stores/drag'
import { useEnvironmentStore } from '../../stores/environment'
import { useShellsStore } from '../../stores/shells'
import { useViewStore } from '../../stores/view'
import { useOverlaysStore } from '../../stores/overlays'
import { pasteStepOf } from '../../terminal/clipboard-paste'
import { terminalKeysFor, type TerminalAction } from '../../terminal/terminal-keys'
import { shellDropText } from '../../terminal/shell-drop'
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
 * Aufbau, Größe, WebGL und Tasten wie beim Terminal einer Session (`useXterm`).
 */
const props = withDefaults(
  defineProps<{
    shellId: string
    /** In einem Feld, also bedienbar. */
    fullscreen: boolean
    sidebarActive?: boolean | undefined
    /** Wohin das Terminal gehört. Ohne Ziel bleibt es unsichtbar, wo es ist. */
    target?: HTMLElement | undefined
  }>(),
  // Ohne Angabe gilt die Tastatur des Hauptbereichs. Vue machte ein fehlendes Boolean sonst zu
  // `false`, und das Terminal bekäme nie die Tastatur.
  { sidebarActive: undefined }
)

const shells = useShellsStore()
const hasKeys = computed(() => props.sidebarActive ?? shells.hasKeys(props.shellId))
const view = useViewStore()
const dialogs = useDialogsStore()
const drag = useDragStore()
const environment = useEnvironmentStore()
const overlays = useOverlaysStore()
const host = useTemplateRef('host')
const shellId = props.shellId
const connection = crypto.randomUUID()
let unmounted = false
const currentMount = (): boolean => !unmounted && props.shellId === shellId
const currentConnection = (other: string | undefined): boolean =>
  currentMount() && (other === undefined || other === connection)

const { terminal, openLive, fit, useWebgl, bindKeys } = useXterm(host, {
  addons: () => [new WebLinksAddon((_event, url) => api.app.openExternal({ url }))],
  resized: () => fits.request(props.fullscreen)
})
/** Kopieren und Einfügen mit Strg unter Windows und Linux, wie im Terminal einer Session. */
const keys = terminalKeysFor(api.host)
const sizing = terminalSizingFor(api.host)
const fits = fitScheduler(fit, sizing)
/** Neue Größen gehen gebremst an die PTY, wie bei den Sessions. */
const resizes = resizeThrottle((size) => {
  if (currentMount()) api.shell.resize({ shellId, size, connection })
}, sizing.resizeIntervalMs)
const cleanups: (() => void)[] = [() => fits.dispose(), () => resizes.dispose()]
const focus = useTerminalFocus(
  [
    () => props.fullscreen,
    () => props.target,
    hasKeys,
    () => dialogs.open,
    () => drag.pickerOpen,
    () => overlays.top?.id,
    () => (props.sidebarActive === undefined ? view.activePane : undefined),
    () => props.shellId,
    () => shells.byId(props.shellId)?.state
  ],
  activate
)

/**
 * Öffnet das Terminal eine Shell, die schon lief (nach dem Neuladen oder einem
 * neuen Einhängen), schreibt ihr Puffer in ein frisches Terminal. Was darin
 * eine Anfrage an das Terminal war (etwa nach Farben oder der Lage der
 * Schreibmarke), beantwortete xterm.js noch einmal, und die Antwort käme als
 * Eingabe in die Shell. Darum gehen während der markierten Wiedergabe keine
 * Antworten an die Shell. xterm verarbeitet die Schreib-Rückrufe in Reihenfolge
 * vor dem jeweils nächsten Stück; auch bei einer geteilten Abfrage.
 */
let stream: 'waiting' | 'replay' | 'live' = 'live'

/** Die Kopfzeile des Feldes, die Suche, ein Dialog oder das Fenster „Daneben“ hat die Tastatur und behält sie. */
function keysHeldElsewhere(): boolean {
  if (holdsFocus(props.target?.closest('.shell-pane'))) return true
  const kind = dialogs.open?.kind
  return kind === 'rename' || kind === 'rename-shell' || kind === 'search' || drag.pickerOpen
}

/** Die Tastatur nur im aktiven Feld. */
function activate(): void {
  if (unmounted || !terminal.element) return
  if (!props.fullscreen) return terminal.blur()
  useWebgl()
  fit()
  if (!hasKeys.value) return terminal.blur()
  if (!overlays.covered && !keysHeldElsewhere()) terminal.focus()
}

/** Strg+V, Strg+C mit Markierung, Umschalt+Enter und der Rechtsklick unter Windows und Linux, wie bei einer Session. */
async function perform(action: TerminalAction): Promise<void> {
  if (!currentMount()) return
  if (action.kind === 'send') return api.shell.write({ shellId, connection, data: action.data })
  if (action.kind === 'copy') {
    void api.clipboard.writeText(terminal.getSelection())
    return terminal.clearSelection()
  }
  if (action.kind !== 'paste') return
  if (!props.fullscreen || !hasKeys.value || overlays.covered || shells.byId(shellId)?.state !== 'open') return
  const stillWanted = focus.intent(true, terminal.element)
  const content = await api.clipboard.readPaste()
  if (!stillWanted()) return
  const step = pasteStepOf(content, undefined)
  if (step.kind === 'insert') terminal.paste(step.text)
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
  if (currentMount() && document.visibilityState === 'hidden') acks?.hidden()
})

function listen(): void {
  const flow = outputAcks((chars) => api.shell.ack({ shellId, chars, connection }))
  acks = flow
  cleanups.push(
    api.shell.onData(shellId, ({ data, phase, connection: source }) => {
      if (!currentConnection(source)) return
      if (phase === 'replay') stream = data ? 'replay' : 'live'
      else if (stream === 'waiting') stream = 'live'
      if (!data) return
      shells.connected(shellId)
      const done = flow.received(data.length, document.visibilityState !== 'hidden')
      terminal.write(data, () => {
        if (!currentMount()) return
        if (phase === 'replay') stream = 'live'
        done()
      })
    }),
    api.shell.onExit(shellId, ({ exit, connection: source }) => {
      if (!currentConnection(source)) return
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

/** Bei einer gehaltenen Shell beginnen Antworten erst mit dem markierten Live-Abschnitt. */
function forward(): void {
  const entry = shells.byId(shellId)
  if (entry?.fromReload || entry?.connected) stream = 'waiting'
  const input = terminal.onData((data) => {
    if (currentMount() && stream === 'live') api.shell.write({ shellId, connection, data })
  })
  const resize = terminal.onResize((size) => resizes.request(size))
  cleanups.push(
    () => input.dispose(),
    () => resize.dispose()
  )
}

async function start(): Promise<void> {
  listen()
  followTitle()
  forward()
  try {
    const entry = shells.byId(shellId)
    const retained = entry?.fromReload
    const folder = entry?.startIn
    // Im Worktree (worktree-management/22): Den Ordner prüft der Hauptprozess gegen die Worktrees der Umgebung.
    const worktree = entry?.worktree
    const size = { cols: terminal.cols, rows: terminal.rows }
    const result = await api.shell.open({
      shellId,
      size,
      connection,
      ...(folder ? { folder } : {}),
      ...(worktree ? { worktree } : {}),
      ...(retained && { retained })
    })
    if (!currentMount()) return
    if (retained && !result.ok && result.reason === 'cancelled') return shells.ended(shellId, { kind: 'lost' })
    if (!retained && stream === 'waiting') stream = 'live'
    shells.opened(shellId, result)
  } catch (error) {
    if (!currentMount()) return
    reportError('Shell öffnen', error)
    shells.ended(shellId, { kind: 'start-failed' })
  }
}

/** Etwas, das die Shell annimmt, schwebt über ihrem Terminal. */
const dragOverShell = ref(false)

/**
 * Nur eine offene Shell mit Antwort auf `shell.open` nimmt etwas an: Ihr Name
 * bestimmt die Schreibweise der Pfade (terminal/61).
 */
function takes(event: DragEvent): boolean {
  const entry = shells.byId(props.shellId)
  return shellTakesDrop({ open: entry?.state === 'open' && entry.shell !== undefined }, event.dataTransfer)
}

/** Erst das Abfangen erlaubt das Loslassen. */
function dragOver(event: DragEvent): void {
  if (!takes(event)) return
  event.preventDefault()
  event.dataTransfer!.dropEffect = 'copy'
  dragOverShell.value = true
}

function dragLeave(event: DragEvent): void {
  const surface = event.currentTarget
  if (surface instanceof HTMLElement && event.relatedTarget instanceof Node && surface.contains(event.relatedTarget))
    return
  dragOverShell.value = false
}

/**
 * Fügt die absoluten Pfade in der Schreibweise der Shell ein, ohne abzuschicken,
 * wie aus der Zwischenablage (Bracketed Paste, wenn die Shell es will). Danach
 * hat das Terminal im aktiven Feld die Tastatur.
 */
function drop(event: DragEvent): void {
  dragOverShell.value = false
  if (!takes(event)) return
  event.preventDefault()
  const transfer = event.dataTransfer
  const text = shellDropText(
    { shell: shells.byId(props.shellId)?.shell, system: api.host.id, root: environment.environment?.path },
    droppedEntry(transfer),
    () => [...(transfer?.files ?? [])].map((file) => api.pathOfFile(file))
  )
  if (!text) return
  terminal.paste(text)
  if (props.fullscreen && hasKeys.value) terminal.focus()
}

/**
 * Die Stelle, an der das Terminal hängt, nimmt das Ziehen an, im Feld wie in
 * der Kachel: Dort ist das Terminal selbst `inert` und lässt die Maus durch.
 */
watch(
  () => props.target,
  (target, _old, onCleanup) => {
    if (!target) return
    target.addEventListener('dragover', dragOver)
    target.addEventListener('dragleave', dragLeave)
    target.addEventListener('drop', drop)
    onCleanup(() => {
      target.removeEventListener('dragover', dragOver)
      target.removeEventListener('dragleave', dragLeave)
      target.removeEventListener('drop', drop)
      dragOverShell.value = false
    })
  },
  { immediate: true }
)

// Ein Zug aus dem Baum, der woanders endet, nimmt die Hervorhebung mit.
watch(
  () => drag.dragging,
  (dragging) => {
    if (!dragging) dragOverShell.value = false
  }
)

onMounted(async () => {
  if (!(await focus.open(openLive))) return
  if (keys)
    bindKeys(
      keys,
      (action) => void perform(action),
      () => props.fullscreen
    )
  await start()
})

onUnmounted(() => {
  unmounted = true
  cleanups.forEach((cleanup) => cleanup())
})
</script>

<template>
  <Teleport :to="target" :disabled="!target">
    <div
      class="pane shell-terminal terminal-surface"
      :class="{ preview: !fullscreen, 'drop-ready': dragOverShell }"
      :inert="!fullscreen"
    >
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
