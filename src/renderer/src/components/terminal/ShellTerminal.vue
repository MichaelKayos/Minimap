<script setup lang="ts">
import { WebLinksAddon } from '@xterm/addon-web-links'
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { outputAcks } from '../../../../shared/terminal/output-flow'
import { terminalNotice } from '../../../../shared/terminal-notice'
import { api } from '../../app/api'
import { useDomEvent } from '../../composables/use-dom-event'
import { m } from '../../composables/use-i18n'
import { useXterm } from '../../composables/use-xterm'
import { reportError } from '../../errors/report-error'
import { droppedEntry, shellTakesDrop } from '../../explorer/file-drag'
import { useDialogsStore } from '../../stores/dialogs'
import { useDragStore } from '../../stores/drag'
import { useEnvironmentStore } from '../../stores/environment'
import { useShellsStore } from '../../stores/shells'
import { useViewStore } from '../../stores/view'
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
const host = useTemplateRef('host')

const { terminal, openLive, fit, useWebgl, bindKeys } = useXterm(host, {
  addons: () => [new WebLinksAddon((_event, url) => api.app.openExternal({ url }))],
  resized: () => fits.request(props.fullscreen)
})
/** Kopieren und Einfügen mit Strg unter Windows und Linux, wie im Terminal einer Session. */
const keys = terminalKeysFor(api.host)
const sizing = terminalSizingFor(api.host)
const fits = fitScheduler(fit, sizing)
/** Neue Größen gehen gebremst an die PTY, wie bei den Sessions. */
const resizes = resizeThrottle((size) => api.shell.resize({ shellId: props.shellId, size }), sizing.resizeIntervalMs)
const cleanups: (() => void)[] = [() => fits.dispose(), () => resizes.dispose()]
let unmounted = false

/**
 * Öffnet das Terminal eine Shell, die schon lief (nach dem Neuladen oder einem
 * neuen Einhängen), schreibt ihr Puffer in ein frisches Terminal. Was darin
 * eine Anfrage an das Terminal war (etwa nach Farben oder der Lage der
 * Schreibmarke), beantwortete xterm.js noch einmal, und die Antwort käme als
 * Eingabe in die Shell. Darum geht bis nach dem Puffer nichts aus dem Terminal
 * an die Shell; kommt keiner, ab der Antwort auf `shell.open`.
 */
let replaying = false
/** Ob schon Ausgabe kam, seit dieses Terminal die Shell öffnete. */
let received = false

/** Die Kopfzeile des Feldes, die Suche, ein Dialog oder das Fenster „Daneben“ hat die Tastatur und behält sie. */
function keysHeldElsewhere(): boolean {
  const focused = document.activeElement
  if (props.target?.closest('.shell-pane')?.contains(focused)) return true
  if (focused?.closest('#sidebar-panel-sessions .search-field')) return true
  const kind = dialogs.open?.kind
  return kind === 'rename' || kind === 'rename-shell' || kind === 'search' || drag.pickerOpen
}

/** Die Tastatur nur im aktiven Feld. */
function activate(): void {
  if (!props.fullscreen) return terminal.blur()
  useWebgl()
  fit()
  if (!hasKeys.value) return terminal.blur()
  if (!keysHeldElsewhere()) terminal.focus()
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

/** Nach dem ersten Stück, dem Puffer, darf das Terminal wieder antworten (`replaying`). */
function afterReplay(done: (() => void) | undefined): (() => void) | undefined {
  if (!replaying) return done
  return () => {
    replaying = false
    done?.()
  }
}

function listen(): void {
  const { shellId } = props
  const flow = outputAcks((chars) => api.shell.ack({ shellId, chars }))
  acks = flow
  cleanups.push(
    api.shell.onData(shellId, ({ data }) => {
      received = true
      shells.connected(shellId)
      terminal.write(data, afterReplay(flow.received(data.length, document.visibilityState !== 'hidden')))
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

/** Eingabe und Größe gehen an die Shell; bis nach dem Puffer keine Antworten (`replaying`). */
function forward(): void {
  const entry = shells.byId(props.shellId)
  replaying = entry?.fromReload === true || entry?.connected === true
  const input = terminal.onData((data) => {
    if (!replaying) api.shell.write({ shellId: props.shellId, data })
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
    const entry = shells.byId(props.shellId)
    const folder = entry?.startIn
    // Im Worktree (worktree-management/22): Den Ordner prüft der Hauptprozess gegen die Worktrees der Umgebung.
    const worktree = entry?.worktree
    const size = { cols: terminal.cols, rows: terminal.rows }
    const result = await api.shell.open({
      shellId: props.shellId,
      size,
      ...(folder ? { folder } : {}),
      ...(worktree ? { worktree } : {})
    })
    // Der Puffer kommt vor der Antwort; ohne Puffer (leer) antwortet das Terminal ab jetzt.
    if (!received) replaying = false
    if (!unmounted) shells.opened(props.shellId, result)
  } catch (error) {
    reportError('Shell öffnen', error)
    replaying = false
    if (!unmounted) shells.ended(props.shellId, { kind: 'start-failed' })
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
  if (!(await openLive(activate))) return
  if (keys)
    bindKeys(
      keys,
      (action) => void perform(action),
      () => props.fullscreen
    )
  await start()
})

// Ein Umzug im Dokument nimmt den Fokus mit, darum auch beim Ziel.
watch(
  [
    () => props.fullscreen,
    () => props.target,
    hasKeys,
    () => dialogs.open,
    () => drag.pickerOpen,
    () => (props.sidebarActive === undefined ? view.activePane : undefined)
  ],
  async () => {
    await nextTick()
    activate()
  }
)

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
