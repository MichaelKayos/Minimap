import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { SETTLE_GIVE_UP_MS, settleDetector } from '../../../shared/screen-settle'
import type { SessionId } from '../../../shared/brands'
import type { TerminalData, TerminalExit } from '../../../shared/terminal'
import { pathPlatformFor } from '../../../shared/path-containment'
import { promptReaderOf } from '../../../shared/rename/prompt-screen'
import { api } from '../app/api'
import { errorText } from '../errors/readable-error'
import {
  atBottom,
  attachFollowUp,
  exitReport,
  failureWithScreen,
  outputStep,
  type AttachState,
  type ExitReport
} from '../sessions/attach-outcome'
import { isShown } from '../sessions/start-steps'
import { useTerminalsStore } from '../stores/terminals'
import { useTerminalConnectionsStore } from '../stores/terminal-connections'
import { useEntryMenuStore, type PromptInsertion } from '../stores/entry-menu'
import { usePluginSlotsStore } from '../stores/plugin-slots'
import { useSessionsStore } from '../stores/sessions'
import { useEnvironmentStore } from '../stores/environment'
import { pasteAllowed } from '../terminal/terminal-actions'
import { terminalIsOperable, terminalKeysFor } from '../terminal/terminal-keys'
import { guardTerminalMouse } from '../terminal/terminal-mouse'
import { screenLines, screenOf } from '../terminal/terminal-screen'
import type { ResizeThrottle } from '../terminal/terminal-sizing'
import { m } from './use-i18n'
import { useOpenFile } from './use-open-file'
import { useSessionTerminalFit, waitForStableLayout } from './use-session-terminal-fit'
import { useSessionLinks } from './use-session-links'
import { useSessionTerminalFocus } from './use-session-terminal-focus'
import { useTerminalPasteNotice } from './use-terminal-paste-notice'
import { useTerminalDrop } from './use-terminal-drop'
import { useTerminalView } from './use-terminal-view'

export interface SessionTerminalProps {
  sessionId: SessionId
  /** Im Vollbild, also bedienbar. */
  fullscreen: boolean
  sidebarActive?: boolean | undefined
  /** Wohin das Terminal gehört. Ohne Ziel bleibt es unsichtbar, wo es ist. */
  target?: HTMLElement | undefined
}

/**
 * Das Terminal einer Session (`TerminalPane.vue`): `claude attach` in der
 * Warteschlange, Aufbau bis zum ersten Bild, vorab Getipptes, Ende und „Neu
 * verbinden“, Dateilinks, Ziehen und „In Session einfügen“. Dasselbe Terminal
 * zieht zwischen Kachel und Vollbild um und hat an beiden Orten dieselbe, volle
 * Größe. Aufbau von xterm, Verbindung, Quittung, Tasten und Einfügen kommen aus
 * dem Kern `useTerminalView` (terminal/79).
 */
export function useSessionTerminal(props: SessionTerminalProps) {
  const store = useTerminalsStore()
  const connections = useTerminalConnectionsStore()
  const entryMenu = useEntryMenuStore()
  const sessions = useSessionsStore()

  const environment = useEnvironmentStore()
  const slots = usePluginSlotsStore()
  // Adressen, Links des Programms (OSC 8) und Dateipfade (terminal/59): `useSessionLinks`.
  // Verweise in die App öffnet die Erweiterung, die sie bietet, immer für diese Session (agent-driven-interactions/34).
  const links = useSessionLinks(
    {
      buffer: () => terminal.buffer.active,
      fullscreen: () => props.fullscreen,
      root: () => environment.environment?.path,
      cwd: () => store.known(props.sessionId)?.cwd,
      platform: pathPlatformFor(api.host.id)
    },
    {
      existing: (entries) => api.explorer.existingFiles(entries),
      open: useOpenFile({ fromTerminal: true }),
      // Erst wenn der Dialog weg ist: Solange er modal offen ist, nimmt das Terminal keinen Fokus an.
      answered: () => void focus.afterMove(),
      internal: () => {
        const parts = slots.terminalSession
        return parts && { open: (uri: string) => parts.openLink(props.sessionId, uri) }
      }
    }
  )

  const view = useTerminalView({
    sessionId: props.sessionId,
    options: {
      // Claude Code nutzt die Maus selbst. Mit Option lässt sich trotzdem markieren.
      macOptionClickForcesSelection: true,
      linkHandler: links.linkHandler
    },
    openLink: links.openLink,
    resized: () => resized()
  })
  const { terminal, fit, write } = view
  /** Eigene Tasten für Einfügen, Kopieren und Umschalt+Enter. Nur unter Windows. */
  const keys = terminalKeysFor(api.host)
  /** Dateien aufs Terminal ziehen; es fügt sie ein wie aus der Zwischenablage. */
  const drop = useTerminalDrop(() => ({ fullscreen: props.fullscreen, attachState: attachState.value }), keys, paste)
  const cleanups: (() => void)[] = []

  let unmounted = false
  /**
   * Wie weit `claude attach` ist. Bis zur ersten Ausgabe läuft noch die
   * Login-Shell. `ended`: Es ist zu Ende oder gar nicht erst entstanden.
   */
  const attachState = ref<AttachState>('starting')

  /**
   * Das Terminal ist erst zu sehen, wenn sein Bild steht. Bis dahin zeigt die
   * Ansicht die Schritte des Aufbaus (`StartSteps.vue`).
   */
  const shown = computed(() => isShown(store.builds.get(props.sessionId)))
  store.buildStarted(props.sessionId)
  const restartBlocked = computed(() => store.builds.get(props.sessionId)?.restartBlocked)
  /** Der Prozess, der die Terminals hält, ist abgestürzt: „Neu verbinden“. */
  const connectionLost = ref(false)
  /** `claude attach` endete mit einem Fehler, nachdem das Bild stand: „Neu verbinden“. */
  const endedWith = ref<string>()
  /** Der Versuch, zu dem dieses Terminal gehört (`retryAttach`). */
  const attempt = store.attempts.get(props.sessionId) ?? 0
  /** Wartet, bis es anhängen darf (`attach-queue.ts`). */
  const turn = store.turnKey(props.sessionId, attempt)
  const identity = { sessionId: props.sessionId, connection: view.connection }
  const currentMount = (): boolean =>
    !unmounted && connections.sessions.current(identity) && (store.attempts.get(props.sessionId) ?? 0) === attempt
  /** Wem die Tastatur gehört: `useSessionTerminalFocus`. */
  const focus = useSessionTerminalFocus(props, {
    terminal,
    fit,
    current: currentMount,
    ended: () => attachState.value === 'ended'
  })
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
    if (send) write(send)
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
    terminal.write('', () => failBeforeShown(failureWithScreen(screenLines(terminal), message)))
  }

  function setAttachState(state: AttachState): void {
    attachState.value = state
    syncInsertable()
  }

  /**
   * Meldet dem Store, ob dieses Terminal Eingaben annimmt, auch für „In Session
   * einfügen“ im Rechtsklick-Menü des Baums. Das gilt wie beim Ziehen nur im
   * Vollbild und solange `claude attach` läuft.
   */
  function syncInsertable(): void {
    const takesInput = !unmounted && operable()
    if (takesInput) entryMenu.setInsertable(props.sessionId, paste, pastePrompt)
    else entryMenu.clearInsertable(props.sessionId, paste)
  }

  /**
   * Fügt einen Auftrag nur in die leere Eingabe ein, wie der Anbieter der Session sie zeigt (sessions/94). Mehrzeilige
   * Aufträge dürfen nie als Folge von Eingabetasten ankommen. Welchen Namen die Session in der Eingabe trägt, weiß
   * die Oberfläche nicht; `title` kann auch eine Zusammenfassung sein.
   */
  function pastePrompt(text: string): PromptInsertion {
    if (!shown.value || !operable() || !currentMount() || !terminal.modes.bracketedPasteMode) return false
    const session = sessions.sessions?.find(({ id }) => id === props.sessionId)
    const input = session && promptReaderOf(session.providerId)
    if (!input) return false
    if (!input.showsEmptyInput(screenOf(terminal))) return 'notEmpty'
    terminal.paste(text)
    return true
  }

  /** Fügt den Text ein wie aus der Zwischenablage, danach hat das Terminal die Tastatur. */
  function paste(text: string): void {
    terminal.paste(text)
    terminal.focus()
  }

  const { pasteNotice, showPasteNotice } = useTerminalPasteNotice()

  /** Rechtsklick nur im bedienbaren Terminal. */
  function operable(): boolean {
    return terminalIsOperable({ fullscreen: props.fullscreen, attachState: attachState.value })
  }

  const resized = useSessionTerminalFit(fit, () => props.fullscreen, currentMount, view.sizing)

  /** Neue Größen für die PTY, ab dem Anhängen. */
  let resizes: ResizeThrottle | undefined

  /** Hört auf Ausgabe, Bildschirm-Anfragen und das Ende der Session, bis die Komponente geht. */
  function listen(sessionId: SessionId): void {
    // Nur die eigene Verbindung: Ein alter Versuch derselben Session schreibt nicht mehr hinein.
    const ours = (event: { connection?: string }) =>
      currentMount() && connections.sessions.current({ ...event, sessionId })
    const data = (event: TerminalData): void => {
      const step = outputStep(attachState.value)
      if (!ours(event) || step === 'ignore') return
      if (step === 'first') {
        setAttachState('running')
        store.buildProgress(sessionId, 'output', attempt)
        store.attachDone(turn)
      }
      screen.receive(event.data)
      terminal.write(event.data, view.acked(event.data.length))
    }
    view.follow({ data, exit })
    cleanups.push(
      api.terminal.onReadScreen(sessionId, (request) => {
        // Erst wenn alle Ausgabe von davor gezeichnet ist.
        if (!currentMount() || !connections.sessions.current(request)) return
        terminal.write('', () => {
          if (currentMount()) api.terminal.sendScreen({ requestId: request.requestId, screen: screenOf(terminal) })
        })
      })
    )
    function exit({ exit, ...event }: TerminalExit): void {
      if (!ours(event) || attachState.value === 'ended') return
      setAttachState('ended')
      screen.dispose()
      store.attachDone(turn)
      ended(sessionId, exitReport(exit))
    }
  }

  /** Nach dem Ende der Session: Bei Fehler zeigt das Banner den Weg weiter. */
  function ended(sessionId: SessionId, report: ExitReport): void {
    if (report.step === 'restart-blocked') return store.buildProgress(sessionId, 'restart-blocked', attempt)
    // Ging es nicht wie gewohnt zu Ende, steht der Grund im Terminal, in der Sprache der App.
    if (report.notice) terminal.write(report.notice)
    if (report.step === 'quiet') return
    // Die Meldung kam schon als Ausgabe. Die Session läuft weiter.
    if (report.step === 'connection-lost') {
      connectionLost.value = true
      return failBeforeShown(report.message)
    }
    // Jedes Ende mit Fehler hat einen Weg weiter: das Banner mit „Neu verbinden“ (T9).
    endedWith.value = report.message
    failWithScreen(report.message)
    terminal.write(atBottom(report.message))
  }

  /** Nach der Antwort des Hauptprozesses: aufräumen, was inzwischen nicht mehr gebraucht wird, dann weiter. */
  async function settleAttach(sessionId: SessionId, attached: boolean, stillWanted: () => boolean): Promise<void> {
    const next = attachFollowUp(attached ? 'attached' : 'elsewhere', !currentMount())
    // Ein alter Versuch räumt nur die eigene Verbindung auf, auch wenn die Session schon wieder ein Feld hat.
    if (next === 'detach') return store.detach(identity.sessionId, identity.connection)
    if (next === 'leave') {
      store.attachDone(turn)
      await store.leaveToOtherWindow(sessionId, () => !focus.covered() && stillWanted())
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
      if (view.sizing.layoutWaitMs !== undefined) {
        await waitForStableLayout(() => view.host.value, view.sizing.layoutWaitMs)
        if (!currentMount()) return
        fit()
      }
      const size = { cols: terminal.cols, rows: terminal.rows }
      // Ab jetzt bekommt die PTY nur neue, echte Größen; unter Windows gebremst.
      resizes = view.throttledSize(currentMount, size)
      const stillWanted = store.guardFocusOrder(focus.intent(true))
      const result = await api.terminal.attach({ ...identity, size })
      if (result.ok) await settleAttach(sessionId, result.attached, stillWanted)
      else attachFailed(sessionId, result.failure.message)
    } catch (error) {
      attachFailed(sessionId, errorText(error))
    }
  }

  /** Das Anhängen ist gescheitert (`busy`, `elsewhere` oder Unerwartetes): Der Grund steht im Terminal. */
  function attachFailed(sessionId: SessionId, reason: string): void {
    if (attachFollowUp('failed', !currentMount()) === 'nothing') return
    store.attachDone(turn)
    setAttachState('ended')
    screen.dispose()
    const message = m().environment.terminal.openFailed(reason)
    failBeforeShown(message)
    terminal.write(atBottom(message))
    store.fail(sessionId)
  }

  /** Tastatur, Rechtsklick und Auswahl des Terminals; sie gelten, bis die Komponente geht. */
  function bindKeys(keys: NonNullable<ReturnType<typeof terminalKeysFor>>, element: HTMLElement): void {
    view.bindActions(keys, {
      alive: currentMount,
      menuAllowed: operable,
      // Strg+V: Text wie eingefügt, ein Bild als Taste für claude, sonst ein kurzer Hinweis.
      clipboard: {
        allowed: () =>
          pasteAllowed({
            fullscreen: props.fullscreen,
            hasKeys: focus.hasKeys.value,
            covered: focus.covered(),
            running: attachState.value !== 'ended'
          }),
        intent: () => focus.intent(true, terminal.element),
        imageKey: keys.pasteImage,
        insert: paste,
        notice: showPasteNotice
      }
    })
    // Rechtsklick und Mausbewegung mit Markierung gehören nicht claude (T14).
    cleanups.push(
      guardTerminalMouse(element, () => ({
        fullscreen: props.fullscreen,
        attachState: attachState.value,
        hasSelection: terminal.hasSelection()
      }))
    )
  }

  onMounted(async () => {
    const element = await focus.open(view.openLive)
    if (!element || !currentMount()) return
    terminal.onData(input)
    if (keys) bindKeys(keys, element)
    terminal.onResize((size) => resizes?.request(size))
    links.register(terminal)
    cleanups.push(() => links.dispose())
    void attach()
  })

  // Außerhalb des Vollbilds nimmt das Terminal nichts an.
  watch(() => props.fullscreen, syncInsertable)

  onUnmounted(() => {
    unmounted = true
    // Mit dem Terminal endet sein `claude attach` (terminal/28); die Verbindung gibt der Kern frei.
    store.detach(identity.sessionId, identity.connection)
    syncInsertable()
    screen.dispose()
    store.attachDone(turn)
    store.buildEnded(props.sessionId, attempt)
    cleanups.forEach((cleanup) => cleanup())
  })

  return {
    view,
    terminalId: view.terminalId,
    shown,
    restartBlocked,
    connectionLost,
    endedWith,
    pasteNotice,
    links,
    drop,
    retry: () => store.retryAttach(props.sessionId)
  }
}
