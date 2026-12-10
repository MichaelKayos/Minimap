<script setup lang="ts">
import { attachFollowUp, exitFollowUp, orphanedAttach } from '../../sessions/attach-outcome'
import { WebLinksAddon } from '@xterm/addon-web-links'
import type { IBufferRange } from '@xterm/xterm'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { isPlaceholderLine, SETTLE_GIVE_UP_MS, settleDetector } from '../../../../shared/screen-settle'
import { exitCodeOfPty, type PtyExit } from '../../../../shared/terminal'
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
import { useExplorerStore } from '../../stores/explorer'
import { useViewStore } from '../../stores/view'
import { useXterm } from '../../composables/use-xterm'
import { droppedInput, pasteStepOf } from '../../terminal/clipboard-paste'
import {
  keepsRightButton,
  keepsSelection,
  keyInputOf,
  terminalIsOperable,
  terminalKeysFor,
  type TerminalAction
} from '../../terminal/terminal-keys'
import { isComplete } from '../../sessions/start-steps'
import { fileLinkProvider, openFileUri, type FileLink, type FileLinkSetup } from '../../terminal/file-links'
import { linkKindOf, linkNamesTarget, textInRange } from '../../terminal/terminal-links'
import LinkQuestionDialog from '../dialogs/LinkQuestionDialog.vue'
import { screenLines, screenOf } from '../../terminal/terminal-screen'
import { fitScheduler, resizeThrottle, terminalSizingFor, type ResizeThrottle } from '../../terminal/terminal-sizing'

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
const dialogs = useDialogsStore()
/** „Umbenennen“ und die Dateisuche behalten die Tastatur: Das Terminal nimmt sie ihnen nicht. */
const holdsKeys = computed(() => dialogs.open?.kind === 'rename' || dialogs.open?.kind === 'search')
const drag = useDragStore()
const entryMenu = useEntryMenuStore()
const mainView = useViewStore()
const environment = useEnvironmentStore()
const explorer = useExplorerStore()
const host = ref<HTMLElement>()
const dragOverTerminal = ref(false)

/** Der Hauptprozess lässt nur den Browser öffnen, kein Fenster der App, und prüft die Adresse. */
function openLink(_event: MouseEvent, uri: string): void {
  api.app.openExternal({ url: uri })
}

/**
 * Dateipfade als Links (terminal/55): nur im Vollbild, relativ zum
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
  open: openFile
}

/**
 * Wie Cmd+P: die Datei in ihrem Feld oder daneben, dazu im Baum. Mit Zeile
 * springt das Feld dorthin (terminal/56); `:42-50` geht zu Zeile 42, ohne Auswahl.
 */
function openFile({ entry, position }: FileLink): void {
  void (position
    ? mainView.showFile(entry, { line: position.line, column: position.column })
    : mainView.showFile(entry))
  explorer.reveal(entry)
}

/** Das echte Ziel des Links unter der Maus (A2). */
const linkTip = ref<{ uri: string; x: number; y: number }>()
/** Ein Link, dessen Text ein anderes Ziel nennt, wartet auf die Rückfrage. */
const linkQuestion = ref<{ uri: string; text: string }>()

/**
 * Ein Link, den das Programm selbst ausgibt (OSC 8). Sein Text kann ein anderes
 * Ziel nennen; dann fragt die App mit der vollen Adresse (A2). Eine Datei
 * (`file://`) öffnet wie ein Dateipfad in der App oder gar nicht, nie im
 * System; jede andere Art von Adresse tut nichts (terminal/55).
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
  void nextTick(() => terminal.focus())
}

const { terminal, open, fit, useWebgl } = useXterm(host, {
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
  resized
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
  const send = store.typeEarly(props.sessionId, data, shown.value)
  if (send) api.terminal.write({ sessionId: props.sessionId, data: send })
}

// Was vor dem ersten Bild getippt wurde, auch vor der ID der Session, kommt als
// Eingefügtes an. Das kann auch erst ankommen, wenn das Bild schon steht.
// Steht das Bild, hat das Terminal die Tastatur (T3).
watch([shown, () => store.builds.get(props.sessionId)?.typed], ([visible], [wasVisible]) => {
  if (!visible) return
  if (!wasVisible) void nextTick(activate)
  const typed = store.takeTyped(props.sessionId)
  if (typed) paste(typed)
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
  const { sessionId } = props
  if (action.kind === 'copy') {
    void api.clipboard.writeText(terminal.getSelection())
    terminal.clearSelection()
  } else if (action.kind === 'send') {
    api.terminal.write({ sessionId, data: action.data })
  } else if (action.kind === 'paste') {
    const step = pasteStepOf(await api.clipboard.readPaste(), keys?.pasteImage)
    if (step.kind === 'insert') paste(step.text)
    else if (step.kind === 'image') api.terminal.write({ sessionId, data: step.data })
    else showPasteNotice()
  }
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
function contextMenu(event: MouseEvent): void {
  if (!keys || !terminalIsOperable({ fullscreen: props.fullscreen, attachState: attachState.value })) return
  event.preventDefault()
  void perform(keys.mouseActionOf(terminal.hasSelection()))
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

/** Beim Ziehen am Teiler höchstens so oft eine neue Größe für die PTY. */
const fitWhileMovingMs = 100
let fitTimer: ReturnType<typeof setTimeout> | undefined
/** Die Größe änderte sich beim Ziehen am Teiler. Nur dann muss es beim Loslassen passen. */
let resizedWhileMoving = false

/** Wie das Terminal seine Größe an die PTY gibt (`terminal-sizing.ts`). */
const sizing = terminalSizingFor(api.host)
/** Beim Ziehen am Fenster: Kacheln erst am Ende, das Vollbild im Takt (`terminal-sizing.ts`). */
const fits = fitScheduler(fit, sizing)

/** Die Größe änderte sich. Beim Ziehen am Teiler erst etwas später, sonst nach `fits`. */
function resized(): void {
  if (!mainView.dividerMoving) return fits.request(props.fullscreen)
  resizedWhileMoving = true
  fitTimer ??= setTimeout(() => {
    fitTimer = undefined
    fit()
  }, fitWhileMovingMs)
}

// Nach dem Loslassen stimmt die Größe sofort.
watch(
  () => mainView.dividerMoving,
  (moving) => {
    if (moving || !resizedWhileMoving) return
    resizedWhileMoving = false
    clearTimeout(fitTimer)
    fitTimer = undefined
    fit()
  }
)

/** Neue Größen für die PTY, ab dem Anhängen. */
let resizes: ResizeThrottle | undefined

const nextFrame = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => done()))

/** Höchstens `ms` lang: bis die Schrift geladen ist und ein Bild lang die Größe gleich bleibt. */
async function calmLayout(ms: number): Promise<void> {
  const calm = (async () => {
    await document.fonts.ready
    let last = ''
    for (;;) {
      await nextFrame()
      const now = `${host.value?.clientWidth}x${host.value?.clientHeight}`
      if (now === last) return
      last = now
    }
  })()
  await Promise.race([calm, new Promise((done) => setTimeout(done, ms))])
}

/** Hört auf Ausgabe, Bildschirm-Anfragen und das Ende der Session, bis die Komponente geht. */
function listen(sessionId: string): void {
  cleanups.push(
    api.terminal.onData(sessionId, (output) => {
      if (attachState.value === 'starting') {
        setAttachState('running')
        store.buildProgress(sessionId, 'output', attempt)
        store.attachDone(turn)
      }
      screen.receive(output.data)
      terminal.write(output.data)
    }),
    api.terminal.onReadScreen(sessionId, ({ requestId }) => {
      // Erst wenn alle Ausgabe von davor gezeichnet ist.
      terminal.write('', () => api.terminal.sendScreen({ requestId, screen: screenOf(terminal) }))
    }),
    api.terminal.onExit(sessionId, (exit) => {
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

/** Nach `terminal.attach`: Läuft die Session in einem anderen Fenster, geht das Terminal dorthin. */
async function afterAttach(sessionId: string, next: ReturnType<typeof attachFollowUp>): Promise<void> {
  if (next === 'leave') await store.leaveToOtherWindow(sessionId)
  else if (next === 'fit') {
    // Hat sich der Platz beim Anhängen geändert, bekommt die PTY jetzt die Größe (T10).
    fit()
    resizes?.request({ cols: terminal.cols, rows: terminal.rows })
  }
}

/** Nach der Antwort des Hauptprozesses: aufräumen, was inzwischen nicht mehr gebraucht wird, dann weiter. */
async function settleAttach(sessionId: string, attached: boolean): Promise<void> {
  // Schon abgebaut und kein neues Terminal der Session hier: Das `attach` endet gleich wieder (terminal/28).
  if (orphanedAttach(attached, unmounted, store.openIds.includes(sessionId))) store.detach(sessionId)
  if (!attached) store.attachDone(turn)
  await afterAttach(sessionId, attachFollowUp(attached ? 'attached' : 'elsewhere', unmounted))
}

async function attach(): Promise<void> {
  const { sessionId } = props
  listen(sessionId)
  try {
    // Unter Windows hängen nur wenige zugleich an, die wichtigsten zuerst.
    await store.attachTurn(turn)
    if (unmounted) return
    store.buildProgress(props.sessionId, 'turn', attempt)
    // Kommt nie Ausgabe, ist nach der Obergrenze des Aufbaus trotzdem das nächste dran.
    const turnTimer = setTimeout(() => store.attachDone(turn), SETTLE_GIVE_UP_MS)
    cleanups.push(() => clearTimeout(turnTimer))
    // Erst wenn Schrift und Layout stehen: sonst folgt gleich eine zweite Größe.
    if (sizing.layoutWaitMs !== undefined) {
      await calmLayout(sizing.layoutWaitMs)
      if (unmounted) return
      fit()
    }
    const size = { cols: terminal.cols, rows: terminal.rows }
    // Ab jetzt bekommt die PTY nur neue, echte Größen; unter Windows gebremst.
    resizes = resizeThrottle((next) => api.terminal.resize({ sessionId, size: next }), sizing.resizeIntervalMs, size)
    const result = await api.terminal.attach({ sessionId, size })
    if (result.ok) await settleAttach(sessionId, result.attached)
    else attachFailed(sessionId, result.failure.message)
  } catch (error) {
    attachFailed(sessionId, errorText(error))
  }
}

/** Das Anhängen ist gescheitert (`busy`, `elsewhere` oder Unerwartetes): Der Grund steht im Terminal. */
function attachFailed(sessionId: string, reason: string): void {
  store.attachDone(turn)
  if (attachFollowUp('failed', unmounted) === 'nothing') return
  setAttachState('ended')
  screen.dispose()
  const message = m().environment.terminal.openFailed(reason)
  failBeforeShown(message)
  terminal.write(`${toBottomLine}${message}`)
  store.fail(sessionId)
}

/** Tastatur nur im Vollbild. */
function activate(): void {
  if (!props.fullscreen) return terminal.blur()
  useWebgl()
  fit()
  // In der geteilten Ansicht gehört die Tastatur nur der aktiven Hälfte.
  if (!mainView.hasKeys(props.sessionId)) return terminal.blur()
  // Wer per Tab in die Kopfzeile wechselt, behält den gewählten Knopf im Fokus.
  // Die Schritte des Aufbaus geben die Tastatur ab, sobald es das Terminal gibt.
  const pane = props.target?.closest('.fullscreen')
  if (pane?.contains(document.activeElement) && !document.activeElement?.closest('.start-steps')) return
  // Wer in der Session-Suche der Seitenleiste tippt (Strg+F), behält sie: Ein Terminal, das eben
  // fertig anhängt, nimmt ihr die Tastatur nicht weg. Öffnet Enter dort eine Session, gibt die Suche
  // den Fokus vorher ab (SessionTree.vue).
  if (document.activeElement?.closest('#sidebar-panel-sessions .search-field')) return
  if (!holdsKeys.value && !drag.pickerOpen) terminal.focus()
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
  const text = droppedInput(
    droppedMention(transfer),
    keys?.droppedPathsText,
    transfer ? () => [...transfer.files].map((file) => api.pathOfFile(file)) : undefined
  )
  if (text) paste(text)
}

/** Tastatur, Rechtsklick und Auswahl des Terminals; sie gelten, bis die Komponente geht. */
function bindKeys(keys: NonNullable<ReturnType<typeof terminalKeysFor>>, element: HTMLElement): void {
  terminal.attachCustomKeyEventHandler((event) => {
    const action = keys.keyActionOf(keyInputOf(event), terminal.hasSelection())
    if (action.kind === 'pass') return true
    // Ohne `preventDefault`: Das Menü bekommt die Taste noch.
    if (action.kind === 'menu') return false
    // Sonst fügte auch der Browser ein, und das Menü bekäme die Taste.
    event.preventDefault()
    void perform(action)
    return false
  })
  element.addEventListener('contextmenu', contextMenu)
  cleanups.push(() => element.removeEventListener('contextmenu', contextMenu))
  for (const type of ['mousedown', 'mouseup'] as const) {
    element.addEventListener(type, keepRightButton, true)
    cleanups.push(() => element.removeEventListener(type, keepRightButton, true))
  }
  element.addEventListener('mousemove', keepSelection, true)
  cleanups.push(() => element.removeEventListener('mousemove', keepSelection, true))
}

onMounted(async () => {
  // Erst danach ist das Terminal an seinem Ziel.
  await nextTick()
  if (!(await open())) return
  const element = host.value!
  if (__MINIMAP_E2E__) Object.assign(element, { minimapTerminal: terminal })
  useWebgl()
  fit()
  activate()
  terminal.onData(input)
  if (keys) bindKeys(keys, element)
  terminal.onResize((size) => resizes?.request(size))
  const fileLinkRegistration = terminal.registerLinkProvider(fileLinkProvider(fileLinks))
  cleanups.push(() => fileLinkRegistration.dispose())
  cleanups.push(() => {
    clearTimeout(fitTimer)
    fits.dispose()
    resizes?.dispose()
  })
  void attach()
})

// Ein Umzug im Dokument nimmt den Fokus mit, darum auch beim Ziel.
watch(
  // Bei Dialogen ändert sich, ob das Terminal Tastaturfokus übernehmen darf.
  [
    () => props.fullscreen,
    () => props.target,
    holdsKeys,
    () => drag.pickerOpen,
    () => mainView.hasKeys(props.sessionId)
  ],
  async () => {
    await nextTick()
    activate()
  }
)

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
  // Mit dem Terminal endet sein `claude attach` (terminal/28).
  store.detach(props.sessionId)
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
      class="pane"
      :class="{ preview: !fullscreen, 'drop-ready': dragOverTerminal }"
      :inert="!fullscreen"
      @dragover="dragOver"
      @dragleave="dragLeave"
      @drop="drop"
    >
      <div ref="host" class="host" :class="{ waiting: !shown }"></div>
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
.pane {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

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

/* Abstand zum Rahmen. Die Kachel rechnet ihn in --terminal-frame-inset mit. */
.host {
  position: absolute;
  inset: 12px;
  overflow: hidden;
  /*
   * Die Ebenen von xterm.js bleiben unter sich. Unter macOS (WebGL) liegt sonst die
   * Ebene für Links (z-index 2) über dem Hinweis `.lost`, und „Neu verbinden“ nimmt
   * keinen Klick an (gesehen in der E2E unter macOS in CI; auf einem Mac nicht geprüft).
   */
  isolation: isolate;
}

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

/*
 * Aus 13px werden etwa 8,3px: So zeigt eine Kachel ab 428 px Breite 80 Spalten
 * (Feinschliff 12). Unten links bündig, der Rest ist abgeschnitten.
 */
.preview {
  pointer-events: none;
}

.preview .host {
  top: auto;
  right: auto;
  bottom: 4px;
  left: 4px;
  /* Die Kachel zeigt einen Ausschnitt eines Terminals in Vollbildgröße. */
  width: calc(100cqw - var(--terminal-frame-inset, 40px));
  height: calc(100cqh - var(--header-height) - var(--terminal-frame-inset, 40px));
  transform: scale(0.64);
  transform-origin: left bottom;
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
