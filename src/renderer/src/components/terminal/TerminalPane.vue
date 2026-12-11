<script setup lang="ts">
import { attachFollowUp, exitFollowUp } from '../../sessions/attach-outcome'
import { WebLinksAddon } from '@xterm/addon-web-links'
import type { IBufferRange } from '@xterm/xterm'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { isPlaceholderLine, SETTLE_GIVE_UP_MS, settleDetector } from '../../../../shared/screen-settle'
import { exitCodeOfPty, type PtyExit, type TerminalData } from '../../../../shared/terminal'
import { pathPlatformFor } from '../../../../shared/path-containment'
import { terminalNotice } from '../../../../shared/terminal-notice'
import { api } from '../../app/api'
import { droppedMention, terminalTakesDrop } from '../../explorer/file-drag'
import { m } from '../../composables/use-i18n'
import { errorText } from '../../errors/readable-error'
import { useTerminalsStore } from '../../stores/terminals'
import { useDialogsStore } from '../../stores/dialogs'
import { useDragStore } from '../../stores/drag'
import { useEntryMenuStore } from '../../stores/entry-menu'
import { useEnvironmentStore } from '../../stores/environment'
import { useViewStore } from '../../stores/view'
import { useOverlaysStore } from '../../stores/overlays'
import { useOpenFile } from '../../composables/use-open-file'
import { useSessionTerminalFit, waitForStableLayout } from '../../composables/use-session-terminal-fit'
import { holdsFocus, useTerminalFocus } from '../../composables/use-terminal-intent'
import { useXterm } from '../../composables/use-xterm'
import { droppedInput, pasteStepOf } from '../../terminal/clipboard-paste'
import {
  keepsRightButton,
  keepsSelection,
  terminalIsOperable,
  terminalKeysFor,
  type TerminalAction
} from '../../terminal/terminal-keys'
import { isComplete } from '../../sessions/start-steps'
import { fileLinkProvider, openFileUri, type FileLinkSetup } from '../../terminal/file-links'
import { linkKindOf, linkNamesTarget, textInRange } from '../../terminal/terminal-links'
import LinkQuestionDialog from '../dialogs/LinkQuestionDialog.vue'
import { screenLines, screenOf } from '../../terminal/terminal-screen'
import { resizeThrottle, terminalSizingFor, type ResizeThrottle } from '../../terminal/terminal-sizing'

/**
 * Das Terminal einer Session. Dasselbe Terminal zieht zwischen Kachel und
 * Vollbild um und hat an beiden Orten dieselbe, volle Größe. Die Kachel zeigt
 * davon verkleinert die unteren Zeilen und lässt nur zusehen.
 */
const props = withDefaults(
  defineProps<{
    sessionId: TerminalData['sessionId']
    /** Im Vollbild, also bedienbar. */
    fullscreen: boolean
    sidebarActive?: boolean | undefined
    /** Wohin das Terminal gehört. Ohne Ziel bleibt es unsichtbar, wo es ist. */
    target?: HTMLElement | undefined
  }>(),
  // Ohne Angabe gilt die Tastatur des Hauptbereichs. Vue machte ein fehlendes Boolean sonst zu
  // `false`, und das Terminal bekäme nie die Tastatur.
  { sidebarActive: undefined }
)
const store = useTerminalsStore()
const dialogs = useDialogsStore()
/** „Umbenennen“ und die Dateisuche behalten die Tastatur: Das Terminal nimmt sie ihnen nicht. */
const holdsKeys = computed(() => {
  const kind = dialogs.open?.kind
  return kind === 'rename' || kind === 'rename-shell' || kind === 'search'
})
const drag = useDragStore()
const entryMenu = useEntryMenuStore()
const mainView = useViewStore()
const overlays = useOverlaysStore()
const hasKeys = computed(() => props.sidebarActive ?? mainView.hasKeys(props.sessionId))
const environment = useEnvironmentStore()
const host = ref<HTMLElement>()
const dragOverTerminal = ref(false)

/** Der Hauptprozess lässt nur den Browser öffnen, kein Fenster der App, und prüft die Adresse. */
function openLink(_event: MouseEvent, uri: string): void {
  api.app.openExternal({ url: uri })
}

/**
 * Dateipfade als Links (terminal/59): nur im Vollbild, relativ zum
 * Arbeitsordner der Session oder zur Umgebung, nur vorhandene Dateien.
 */
const fileLinks: FileLinkSetup = {
  buffer: () => terminal.buffer.active,
  context: () => {
    const root = environment.environment?.path
    if (!props.fullscreen || !root) return undefined
    return { root, cwd: store.known(props.sessionId)?.cwd, platform: pathPlatformFor(api.host.id) }
  },
  existing: (entries) => api.explorer.existingFiles(entries),
  // Wie Cmd+P; `:42-50` geht zu Zeile 42, ohne Auswahl (terminal/60).
  open: useOpenFile()
}

/** Das echte Ziel des Links unter der Maus (A2). */
const linkTip = ref<{ uri: string; x: number; y: number }>()
/** Ein Link, dessen Text ein anderes Ziel nennt, wartet auf die Rückfrage. */
const linkQuestion = ref<{ uri: string; text: string }>()

/**
 * Ein Link, den das Programm selbst ausgibt (OSC 8). Sein Text kann ein anderes
 * Ziel nennen; dann fragt die App mit der vollen Adresse (A2). Eine Datei
 * (`file://`) öffnet wie ein Dateipfad in der App oder gar nicht, nie im
 * System; jede andere Art von Adresse tut nichts (terminal/59).
 */
function activateLink(event: MouseEvent, uri: string, range: IBufferRange): void {
  linkTip.value = undefined
  const kind = linkKindOf(uri)
  if (kind === 'file') return void openFileUri(fileLinks, uri)
  if (kind !== 'web') return
  const text = textInRange(terminal.buffer.active, range)
  if (linkNamesTarget(text, uri)) openLink(event, uri)
  else linkQuestion.value = { uri, text }
}

function answerLink(open: boolean): void {
  const question = linkQuestion.value
  linkQuestion.value = undefined
  if (open && question) api.app.openExternal({ url: question.uri })
  // Erst wenn der Dialog weg ist: Solange er modal offen ist, nimmt das Terminal keinen Fokus an.
  void focus.afterMove()
}

const {
  terminal,
  openLive,
  fit,
  useWebgl,
  bindKeys: bindTerminalKeys
} = useXterm(host, {
  options: {
    // Claude Code nutzt die Maus selbst. Mit Option lässt sich trotzdem markieren.
    macOptionClickForcesSelection: true,
    // Für Links, die das Programm selbst als Link ausgibt (OSC 8). Auch `file://`;
    // was nicht ins Web führt, entscheidet `activateLink`.
    linkHandler: {
      allowNonHttpProtocols: true,
      activate: activateLink,
      hover: (event, uri) => {
        // Nur Web-Links nennen ihr Ziel; ein Dateilink zeigt keinen Tooltip.
        if (linkKindOf(uri) === 'web') linkTip.value = { uri, x: event.clientX, y: event.clientY }
      },
      leave: () => (linkTip.value = undefined)
    }
  },
  addons: () => [new WebLinksAddon(openLink)],
  resized: () => resized()
})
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

/**
 * Das Terminal ist erst zu sehen, wenn sein Bild steht. Bis dahin zeigt die
 * Ansicht die Schritte des Aufbaus (`StartSteps.vue`).
 */
const shown = computed(() => {
  const build = store.builds.get(props.sessionId)
  return !build || isComplete(build)
})
store.buildStarted(props.sessionId)
/** Der Prozess, der die Terminals hält, ist abgestürzt: „Neu verbinden“. */
const connectionLost = ref(false)
/** `claude attach` endete mit einem Fehler, nachdem das Bild stand: „Neu verbinden“. */
const endedWith = ref<string>()
/** Wartet, bis es anhängen darf (`attach-queue.ts`). */
const turn = store.turnKey(props.sessionId, store.attempts.get(props.sessionId) ?? 0)
/** Der Versuch, zu dem dieses Terminal gehört (`retryAttach`). */
const attempt = store.attempts.get(props.sessionId) ?? 0
const identity = { sessionId: props.sessionId, connection: store.connections.open(props.sessionId) }
const currentMount = (): boolean =>
  !unmounted && store.connections.current(identity) && (store.attempts.get(props.sessionId) ?? 0) === attempt
const focus = useTerminalFocus(
  [
    () => props.fullscreen,
    () => props.target,
    () => props.sessionId,
    holdsKeys,
    () => drag.pickerOpen,
    () => overlays.top?.id,
    () => (props.sidebarActive === undefined ? mainView.activePane : undefined),
    hasKeys,
    currentMount,
    () => attachState.value === 'ended'
  ],
  activate
)
/** Meldet dem Aufbau, wann das Bild steht und ob Claude Code die Session weckt. */
const screen = settleDetector(
  () => store.buildProgress(props.sessionId, 'settled', attempt),
  (note) => store.buildProgress(props.sessionId, note, attempt)
)

/**
 * Bis zum ersten Bild geht alles in den Puffer des Aufbaus, in der
 * Reihenfolge; nur Antworten des Terminals gehen sofort zur Session (T4).
 */
function input(data: string): void {
  if (!currentMount()) return
  const send = store.typeEarly(props.sessionId, data, shown.value)
  if (send) api.terminal.write({ sessionId: props.sessionId, data: send })
}

// Was vor dem ersten Bild getippt wurde, auch vor der ID der Session, kommt als
// Eingefügtes an. Das kann auch erst ankommen, wenn das Bild schon steht.
// Steht das Bild, hat das Terminal die Tastatur (T3).
watch([shown, () => store.builds.get(props.sessionId)?.typed], ([visible], [wasVisible]) => {
  if (!visible || !currentMount()) return
  if (!wasVisible) void focus.afterMove()
  const typed = store.takeTyped(props.sessionId)
  if (typed) terminal.paste(typed)
})

/** Scheitert vor dem ersten Bild: Die Meldung steht am Schritt. */
function failBeforeShown(message: string): void {
  if (!shown.value) store.buildProgress(props.sessionId, { failure: message }, attempt)
}

/**
 * Endet `claude attach` vor dem ersten Bild, steht sein Grund im Terminal:
 * dessen nicht leere Zeilen ohne die Platzhalter, dann die Meldung (T8).
 */
function failWithScreen(message: string): void {
  if (shown.value) return
  terminal.write('', () => {
    const lines = screenLines(terminal).filter((line) => !isPlaceholderLine(line))
    failBeforeShown([...lines, message].join('\n'))
  })
}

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
  const takesInput = !unmounted && terminalIsOperable({ fullscreen: props.fullscreen, attachState: attachState.value })
  if (takesInput) entryMenu.setInsertable(props.sessionId, paste)
  else entryMenu.clearInsertable(props.sessionId, paste)
}

/** Fügt den Text ein wie aus der Zwischenablage, danach hat das Terminal die Tastatur. */
function paste(text: string): void {
  terminal.paste(text)
  terminal.focus()
}

/** Was eine Taste oder ein Rechtsklick auslöst (`terminal-keys.ts`). */
async function perform(action: TerminalAction): Promise<void> {
  if (!currentMount()) return
  if (action.kind === 'copy') {
    void api.clipboard.writeText(terminal.getSelection())
    terminal.clearSelection()
  } else if (action.kind === 'send') {
    api.terminal.write({ sessionId: props.sessionId, data: action.data })
  } else if (action.kind === 'paste') {
    await pasteFromClipboard()
  }
}

/** Strg+V: Text wie eingefügt, ein Bild als Taste für claude, sonst ein kurzer Hinweis. */
async function pasteFromClipboard(): Promise<void> {
  if (!props.fullscreen || !hasKeys.value || overlays.covered || attachState.value === 'ended') return
  const { sessionId } = props
  const stillWanted = focus.intent(true, terminal.element)
  const content = await api.clipboard.readPaste()
  if (!stillWanted()) return
  const step = pasteStepOf(content, keys?.pasteImage)
  if (step.kind === 'insert') paste(step.text)
  else if (step.kind === 'image') api.terminal.write({ sessionId, data: step.data })
  else showPasteNotice()
}

/** Kurz sichtbar, wenn Strg+V nichts fand, was ins Terminal passt (T14). */
const pasteNotice = ref(false)
let pasteNoticeTimer: ReturnType<typeof setTimeout> | undefined
function showPasteNotice(): void {
  pasteNotice.value = true
  clearTimeout(pasteNoticeTimer)
  pasteNoticeTimer = setTimeout(() => (pasteNotice.value = false), 3_000)
}

/** Rechtsklick nur im bedienbaren Terminal. */
function operable(): boolean {
  return terminalIsOperable({ fullscreen: props.fullscreen, attachState: attachState.value })
}

/**
 * Die rechte Taste gehört dem Rechtsklick oben. Im Mausmodus meldete xterm.js
 * sie sonst auch an claude, und claude fügte selbst noch einmal ein (T14).
 */
function keepRightButton(event: MouseEvent): void {
  if (keepsRightButton(event, { fullscreen: props.fullscreen, attachState: attachState.value, hasKeys: !!keys })) {
    event.stopPropagation()
  }
}

/**
 * Claude meldet sich jede Mausbewegung (Mausmodus 1003). xterm.js zählt die
 * Meldung als Eingabe und hebt die Markierung auf, bevor Strg+C oder der
 * Rechtsklick sie kopieren. Darum gehen Bewegungen ohne Taste nicht an claude,
 * solange etwas markiert ist (T14).
 */
function keepSelection(event: MouseEvent): void {
  if (keepsSelection(event, { hasKeys: !!keys, hasSelection: terminal.hasSelection() })) event.stopPropagation()
}

/** Wie das Terminal seine Größe an die PTY gibt (`terminal-sizing.ts`). */
const sizing = terminalSizingFor(api.host)
const resized = useSessionTerminalFit(fit, () => props.fullscreen, currentMount, sizing)

/** Neue Größen für die PTY, ab dem Anhängen. */
let resizes: ResizeThrottle | undefined

/** Hört auf Ausgabe, Bildschirm-Anfragen und das Ende der Session, bis die Komponente geht. */
function listen(sessionId: TerminalData['sessionId']): void {
  cleanups.push(
    api.terminal.onData(sessionId, (output) => {
      if (!currentMount() || !store.connections.current(output) || attachState.value === 'ended') return
      if (attachState.value === 'starting') {
        setAttachState('running')
        store.buildProgress(sessionId, 'output', attempt)
        store.attachDone(turn)
      }
      screen.receive(output.data)
      terminal.write(output.data)
    }),
    api.terminal.onReadScreen(sessionId, (request) => {
      // Erst wenn alle Ausgabe von davor gezeichnet ist.
      if (!currentMount() || !store.connections.current(request)) return
      terminal.write('', () => {
        if (currentMount()) api.terminal.sendScreen({ requestId: request.requestId, screen: screenOf(terminal) })
      })
    }),
    api.terminal.onExit(sessionId, (exit) => {
      if (!currentMount() || !store.connections.current(exit) || attachState.value === 'ended') return
      setAttachState('ended')
      screen.dispose()
      store.attachDone(turn)
      // Ging es nicht wie gewohnt zu Ende, steht der Grund im Terminal, in der Sprache der App.
      const notice = terminalNotice(exit.exit, m().failures.terminal)
      if (notice) terminal.write(notice)
      ended(exit.exit)
    })
  )
}

/** Nach dem Ende der Session: Bei Fehler zeigt das Banner den Weg weiter. */
function ended(exit: PtyExit): void {
  const followUp = exitFollowUp(exit)
  if (followUp === 'quiet') return
  // Die Meldung kam schon als Ausgabe. Die Session läuft weiter.
  if (followUp === 'connection-lost') {
    connectionLost.value = true
    return failBeforeShown(m().environment.terminal.connectionLost)
  }
  const message = m().environment.terminal.attachEnded(exitCodeOfPty(exit))
  // Jedes Ende mit Fehler hat einen Weg weiter: das Banner mit „Neu verbinden“ (T9).
  endedWith.value = message
  failWithScreen(message)
  terminal.write(`${toBottomLine}${message}`)
}

/** Nach der Antwort des Hauptprozesses: aufräumen, was inzwischen nicht mehr gebraucht wird, dann weiter. */
async function settleAttach(
  sessionId: TerminalData['sessionId'],
  attached: boolean,
  stillWanted: () => boolean
): Promise<void> {
  const next = attachFollowUp(attached ? 'attached' : 'elsewhere', !currentMount())
  // Ein alter Versuch räumt nur die eigene Verbindung auf, auch wenn die Session schon wieder ein Feld hat.
  if (next === 'detach') return store.detach(identity.sessionId, identity.connection)
  if (next === 'leave') {
    store.attachDone(turn)
    await store.leaveToOtherWindow(sessionId, () => !overlays.covered && stillWanted())
  } else if (next === 'fit') {
    // Hat sich der Platz beim Anhängen geändert, bekommt die PTY jetzt die Größe (T10).
    fit()
    resizes?.request({ cols: terminal.cols, rows: terminal.rows })
  }
}

async function attach(): Promise<void> {
  const { sessionId } = props
  listen(sessionId)
  try {
    // Unter Windows hängen nur wenige zugleich an, die wichtigsten zuerst.
    await store.attachTurn(turn)
    if (!currentMount()) return
    store.buildProgress(props.sessionId, 'turn', attempt)
    // Kommt nie Ausgabe, ist nach der Obergrenze des Aufbaus trotzdem das nächste dran.
    const turnTimer = setTimeout(() => store.attachDone(turn), SETTLE_GIVE_UP_MS)
    cleanups.push(() => clearTimeout(turnTimer))
    // Erst wenn Schrift und Layout stehen: sonst folgt gleich eine zweite Größe.
    if (sizing.layoutWaitMs !== undefined) {
      await waitForStableLayout(() => host.value, sizing.layoutWaitMs)
      if (!currentMount()) return
      fit()
    }
    const size = { cols: terminal.cols, rows: terminal.rows }
    // Ab jetzt bekommt die PTY nur neue, echte Größen; unter Windows gebremst.
    resizes = resizeThrottle(
      (next) => {
        if (currentMount()) api.terminal.resize({ sessionId, size: next })
      },
      sizing.resizeIntervalMs,
      size
    )
    const stillWanted = store.guardFocusOrder(focus.intent(true))
    const result = await api.terminal.attach({ ...identity, size })
    if (result.ok) await settleAttach(sessionId, result.attached, stillWanted)
    else attachFailed(sessionId, result.failure.message)
  } catch (error) {
    attachFailed(sessionId, errorText(error))
  }
}

/** Das Anhängen ist gescheitert (`busy`, `elsewhere` oder Unerwartetes): Der Grund steht im Terminal. */
function attachFailed(sessionId: TerminalData['sessionId'], reason: string): void {
  if (attachFollowUp('failed', !currentMount()) === 'nothing') return
  store.attachDone(turn)
  setAttachState('ended')
  screen.dispose()
  const message = m().environment.terminal.openFailed(reason)
  failBeforeShown(message)
  terminal.write(`${toBottomLine}${message}`)
  store.fail(sessionId)
}

/** Tastatur nur im Vollbild. */
function activate(): void {
  if (!currentMount() || !terminal.element) return
  if (!props.fullscreen) return terminal.blur()
  useWebgl()
  fit()
  // In der geteilten Ansicht gehört die Tastatur nur der aktiven Hälfte.
  if (!hasKeys.value) return terminal.blur()
  if (holdsFocus(props.target?.closest('.fullscreen'), '.start-steps')) return
  if (!holdsKeys.value && !drag.pickerOpen && !overlays.covered) terminal.focus()
}

/**
 * Eine Datei aus dem Baum nimmt nur das bedienbare Terminal an, unter Windows
 * auch Dateien und Ordner aus dem Explorer.
 */
function takes(event: DragEvent): boolean {
  return terminalTakesDrop(
    { fullscreen: props.fullscreen, attachState: attachState.value, windowsDrops: !!keys },
    event.dataTransfer
  )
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
  if (surface instanceof HTMLElement && event.relatedTarget instanceof Node && surface.contains(event.relatedTarget))
    return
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
  const transfer = event.dataTransfer
  const text = droppedInput(droppedMention(transfer), keys?.droppedPathsText, droppedFiles(transfer))
  if (text) paste(text)
}

/** Die Pfade der gezogenen Dateien, erst auf Nachfrage gelesen. */
const droppedFiles = (transfer: DataTransfer | null) =>
  transfer ? () => [...transfer.files].map((file) => api.pathOfFile(file)) : undefined

/** Tastatur, Rechtsklick und Auswahl des Terminals; sie gelten, bis die Komponente geht. */
function bindKeys(keys: NonNullable<ReturnType<typeof terminalKeysFor>>, element: HTMLElement): void {
  bindTerminalKeys(keys, (action) => void perform(action), operable)
  for (const type of ['mousedown', 'mouseup'] as const) {
    element.addEventListener(type, keepRightButton, true)
    cleanups.push(() => element.removeEventListener(type, keepRightButton, true))
  }
  element.addEventListener('mousemove', keepSelection, true)
  cleanups.push(() => element.removeEventListener('mousemove', keepSelection, true))
}

onMounted(async () => {
  const element = await focus.open(openLive)
  if (!element || !currentMount()) return
  terminal.onData(input)
  if (keys) bindKeys(keys, element)
  terminal.onResize((size) => resizes?.request(size))
  const fileLinkRegistration = terminal.registerLinkProvider(fileLinkProvider(fileLinks))
  cleanups.push(() => fileLinkRegistration.dispose())
  cleanups.push(() => resizes?.dispose())
  void attach()
})

// Außerhalb des Vollbilds nimmt das Terminal nichts an.
watch(() => props.fullscreen, syncInsertable)
watch(
  () => drag.dragging,
  (dragging) => {
    if (!dragging) dragOverTerminal.value = false
  }
)

onUnmounted(() => {
  unmounted = true
  store.connections.close(identity)
  // Mit dem Terminal endet sein `claude attach` (terminal/28).
  store.detach(identity.sessionId, identity.connection)
  syncInsertable()
  screen.dispose()
  store.attachDone(turn)
  store.buildEnded(props.sessionId, attempt)
  clearTimeout(pasteNoticeTimer)
  cleanups.forEach((cleanup) => cleanup())
})
</script>

<template>
  <Teleport :to="target" :disabled="!target">
    <div
      class="pane terminal-surface"
      :class="{ preview: !fullscreen, 'drop-ready': dragOverTerminal }"
      :inert="!fullscreen"
      @dragover="dragOver"
      @dragleave="dragLeave"
      @drop="drop"
    >
      <div ref="host" class="host terminal-host" :class="{ waiting: !shown }"></div>
      <p v-if="pasteNotice" class="paste-notice" role="status">{{ m().environment.terminal.nothingToPaste }}</p>
      <div v-if="(connectionLost || endedWith) && shown" class="lost" role="alert">
        <p>{{ connectionLost ? m().environment.terminal.connectionLost : endedWith }}</p>
        <button v-if="fullscreen" type="button" class="button" @click="store.retryAttach(sessionId)">
          {{ m().environment.terminal.reconnect }}
        </button>
      </div>
    </div>
  </Teleport>
  <Teleport to="body">
    <p
      v-if="linkTip"
      class="link-tip"
      role="tooltip"
      :style="{ left: `${linkTip.x + 12}px`, top: `${linkTip.y + 16}px` }"
    >
      {{ linkTip.uri }}
    </p>
  </Teleport>
  <!-- An body: Der Platz dieser Komponente kann unsichtbar sein, das Terminal wandert per Teleport. -->
  <Teleport to="body">
    <LinkQuestionDialog v-if="linkQuestion" :uri="linkQuestion.uri" :text="linkQuestion.text" @answer="answerLink" />
  </Teleport>
</template>

<style scoped>
/* Über dem letzten Bild: Die Verbindung ist weg, die Session läuft weiter. */
.lost {
  position: absolute;
  right: 12px;
  bottom: 12px;
  left: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.lost p {
  margin: 0;
  font-size: var(--text-m);
}

.preview .lost {
  padding: 6px 8px;
}

.preview .lost p {
  font-size: var(--text-s);
}

/* Oben, damit er die Eingabezeile unten nicht verdeckt. */
.paste-notice {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 1;
  max-width: calc(100% - 24px);
  margin: 0;
  padding: 6px 10px;
  font-size: var(--text-m);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  pointer-events: none;
}

/* Lage, Abstand und Vorschau in der Kachel: `.terminal-surface` in styles/components.css. */

/* Bis das Bild steht, unsichtbar in voller Größe. Dann rund 120 ms Überblenden. */
.host {
  transition: opacity 120ms ease-out;
}

.host.waiting {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .host {
    transition: none;
  }

  /* Die Bildlaufleiste von xterm.js blendet sonst weiter ein und aus (gesehen in der E2E unter macOS in CI). */
  .host :deep(.xterm .xterm-scrollable-element > .scrollbar) {
    transition: none;
  }
}

/* Das echte Ziel eines Links im Terminal, an der Maus (A2). */
.link-tip {
  position: fixed;
  -webkit-app-region: no-drag;
  z-index: 20;
  max-width: min(560px, calc(100vw - 24px));
  margin: 0;
  padding: 4px 8px;
  color: var(--text);
  font: var(--text-s) var(--mono);
  overflow-wrap: anywhere;
  pointer-events: none;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
}
</style>
