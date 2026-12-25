import { computed, onMounted, onUnmounted, watch, type ComputedRef, type Ref } from 'vue'
import type { TerminalData, TerminalExit } from '../../../shared/terminal'
import { terminalNotice } from '../../../shared/terminal-notice'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { useDialogsStore } from '../stores/dialogs'
import { useDragStore } from '../stores/drag'
import { useEditingStore } from '../stores/editing'
import { useEnvironmentStore } from '../stores/environment'
import { useOverlaysStore } from '../stores/overlays'
import { useShellsStore } from '../stores/shells'
import { useViewStore } from '../stores/view'
import {
  keptShellLost,
  openOptions,
  streamAfterDrawn,
  streamAfterOpen,
  streamAtStart,
  streamOnChunk,
  type ShellStream
} from '../terminal/shell-stream'
import { titlePerFrame } from '../terminal/shell-title'
import { pasteAllowed } from '../terminal/terminal-actions'
import { dialogKeepsKeys, focusStep, holdsFocus, menuToRelease } from '../terminal/terminal-focus'
import { terminalKeysFor } from '../terminal/terminal-keys'
import { fitScheduler } from '../terminal/terminal-sizing'
import { m } from './use-i18n'
import { useShellDrop } from './use-shell-drop'
import { useTerminalFocus } from './use-terminal-intent'
import { useTerminalView, type TerminalViewModel } from './use-terminal-view'

export interface ShellTerminalProps {
  shellId: string
  /** In einem Feld, also bedienbar. */
  fullscreen: boolean
  sidebarActive?: boolean | undefined
  /** Wohin das Terminal gehört. Ohne Ziel bleibt es unsichtbar, wo es ist. */
  target?: HTMLElement | undefined
}

interface ShellTerminal {
  view: TerminalViewModel
  /** Etwas, das die Shell annimmt, schwebt über ihrem Terminal (`useShellDrop`). */
  dragOverShell: Ref<boolean>
  /** Die erste Ausgabe kam an; bis dahin „Terminal wird verbunden“. */
  connected: ComputedRef<boolean>
}

/**
 * Das Terminal einer Shell (terminal/42, `ShellTerminal.vue`): wie das einer
 * Session zieht es zwischen Kachel und Feld um und hat an beiden Orten dieselbe
 * Größe; die Kachel zeigt davon verkleinert die unteren Zeilen. Es startet die
 * Shell selbst (`shell.open`), sobald es seine Größe kennt, ohne Start-Schritte.
 * Nach dem Neuladen des Fensters öffnet es so die Shell, die weiterlief: Ihr
 * Puffer kommt als erste Ausgabe, bei einer beendeten danach ihr Ende
 * (terminal/48). Aufbau, Größe, Tasten, Einfügen und Quittung kommen aus
 * dem Kern `useTerminalView` (terminal/79).
 */
export function useShellTerminal(props: ShellTerminalProps): ShellTerminal {
  const shells = useShellsStore()
  const hasKeys = computed(() => props.sidebarActive ?? shells.hasKeys(props.shellId))
  const mainView = useViewStore()
  const dialogs = useDialogsStore()
  const drag = useDragStore()
  const overlays = useOverlaysStore()
  const environment = useEnvironmentStore()
  const shellId = props.shellId
  let unmounted = false
  const currentMount = (): boolean => !unmounted && props.shellId === shellId
  const currentConnection = (other: string | undefined): boolean =>
    currentMount() && (other === undefined || other === view.connection)

  const view = useTerminalView({
    openLink: (_event, url) => void api.app.openExternal({ url }),
    resized: () => fits.request(props.fullscreen)
  })
  const { terminal } = view
  /** Kopieren und Einfügen mit Strg unter Windows und Linux, wie im Terminal einer Session; F1 bleibt bei der Shell. */
  const keys = terminalKeysFor(api.host, 'shell')
  const fits = fitScheduler(view.fit, view.sizing)
  /** Neue Größen gehen gebremst an die PTY, wie bei den Sessions. */
  const resizes = view.throttledSize(currentMount)
  const cleanups: (() => void)[] = [() => fits.dispose()]
  const focus = useTerminalFocus(
    [
      () => props.fullscreen,
      () => props.target,
      hasKeys,
      () => dialogs.open,
      () => drag.pickerOpen,
      () => overlays.top?.id,
      () => (props.sidebarActive === undefined ? mainView.activePane : undefined),
      () => props.shellId,
      () => shells.byId(props.shellId)?.state
    ],
    activate
  )

  /** Nach „Terminal schließen“ aus ⋯ und „Abbrechen“ landet das Weitertippen wieder in der Shell (`menuToRelease`). */
  const editing = useEditingStore()
  watch(
    () => !!editing.asking,
    (asking) => {
      if (asking) return
      const state = { fullscreen: props.fullscreen, hasKeys: hasKeys.value, covered: overlays.covered }
      const menu = menuToRelease(state, props.target?.closest('.shell-pane'))
      if (!menu) return
      menu.blur()
      void focus.afterMove()
    },
    { flush: 'post' }
  )

  /**
   * Wann die Antworten des Terminals an die Shell gehen: Während der markierten
   * Wiedergabe einer gehaltenen Shell nicht (`terminal/shell-stream.ts`). xterm
   * verarbeitet die Schreib-Rückrufe in Reihenfolge vor dem jeweils nächsten
   * Stück; auch bei einer geteilten Abfrage.
   */
  let stream: ShellStream = 'live'

  /**
   * Die Tastatur nur im aktiven Feld (`focusStep`). Die Kopfzeile des Feldes, die Suche, ein
   * Dialog oder das Fenster „Daneben“ hat sie und behält sie.
   */
  function activate(): void {
    if (unmounted || !terminal.element) return
    if (props.fullscreen) view.fit()
    const step = focusStep({
      fullscreen: props.fullscreen,
      hasKeys: hasKeys.value,
      paneHolds: () => holdsFocus(props.target?.closest('.shell-pane')),
      dialogHolds: dialogKeepsKeys(dialogs.open?.kind),
      pickerOpen: drag.pickerOpen,
      covered: overlays.covered
    })
    if (step === 'blur') terminal.blur()
    else if (step === 'focus') terminal.focus()
  }

  /**
   * Hört auf Ausgabe und Ende, bevor die Shell startet. Was xterm gezeichnet hat,
   * bestätigt der Kern dem Hauptprozess (Flusskontrolle, `useOutputAcks`): Bei
   * Ausgabe ohne Ende staut sich so nichts, und ^C kommt sofort an.
   */
  function listen(): void {
    view.follow({
      opened: (opened) => {
        if (currentMount()) shells.terminalOpened(shellId, opened.terminalId)
      },
      data: received,
      exit: ended
    })
    function received({ data, phase, connection: source }: TerminalData): void {
      if (!currentConnection(source)) return
      stream = streamOnChunk(stream, phase, !!data)
      if (!data) return
      shells.connected(shellId)
      const done = view.acked(data.length)
      terminal.write(data, () => {
        if (!currentMount()) return
        stream = streamAfterDrawn(stream, phase)
        done()
      })
    }
    function ended({ exit, connection: source }: TerminalExit): void {
      if (!currentConnection(source)) return
      // Ging es nicht wie gewohnt zu Ende, steht der Grund im Terminal, in der Sprache der App.
      const notice = terminalNotice(exit, m().failures.terminal)
      if (notice) terminal.write(notice)
      // Mit Code 0 gehen Kachel und Feld, sonst bleibt die letzte Ausgabe lesbar (terminal/43).
      shells.exited(shellId, exit)
    }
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
    stream = streamAtStart(shells.byId(shellId))
    const input = terminal.onData((data) => {
      if (currentMount() && stream === 'live') view.write(data)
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
      // Ordner, Worktree (worktree-management/22) und `retained` einer gehaltenen Shell (`openOptions`).
      const options = openOptions(shells.byId(shellId))
      const size = { cols: terminal.cols, rows: terminal.rows }
      const result = await api.shell.open({ shellId, size, connection: view.connection, ...options })
      if (!currentMount()) return
      if (keptShellLost(options, result)) return shells.ended(shellId, { kind: 'lost' })
      stream = streamAfterOpen(stream, !!options.retained)
      shells.opened(shellId, result)
    } catch (error) {
      if (!currentMount()) return
      reportError('Shell öffnen', error)
      shells.ended(shellId, { kind: 'start-failed' })
    }
  }

  const { dragOverShell } = useShellDrop(() => props.target, {
    entry: () => shells.byId(props.shellId),
    system: api.host.id,
    root: () => environment.environment?.path,
    pathOfFile: (file) => api.pathOfFile(file),
    droppedEntry: drag.marks.droppedEntry,
    paste: (text) => terminal.paste(text),
    focus: () => {
      if (props.fullscreen && hasKeys.value) terminal.focus()
    },
    dragging: () => drag.dragging
  })

  onMounted(async () => {
    if (!(await focus.open(view.openLive))) return
    // Strg+V, Strg+C mit Markierung, Umschalt+Enter und der Rechtsklick unter Windows und Linux, wie bei einer Session.
    if (keys)
      view.bindActions(keys, {
        alive: currentMount,
        menuAllowed: () => props.fullscreen,
        clipboard: {
          allowed: () =>
            pasteAllowed({
              fullscreen: props.fullscreen,
              hasKeys: hasKeys.value,
              covered: overlays.covered,
              running: shells.byId(shellId)?.state === 'open'
            }),
          intent: () => focus.intent(true, terminal.element),
          insert: (text) => terminal.paste(text)
        }
      })
    await start()
  })

  onUnmounted(() => {
    unmounted = true
    cleanups.forEach((cleanup) => cleanup())
  })

  return { view, dragOverShell, connected: computed(() => !!shells.byId(props.shellId)?.connected) }
}
