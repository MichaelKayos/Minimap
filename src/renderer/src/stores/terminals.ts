import { defineStore } from 'pinia'
import { nextTick, ref, shallowReactive, shallowRef } from 'vue'
import type { NewSessionRequest } from '../../../shared/new-session'
import {
  hostAppPhrases,
  renameBlock,
  runsInBackground,
  type Session,
  type SessionMenuChoice,
  type SessionMenuEntry,
  type StartSessionFailure
} from '../../../shared/session'
import { workspaceTrustTerminalPrefix } from '../../../shared/terminal'

/** Ist der Ort bekannt, geht die Session auf: als Terminal oder als Leseansicht. */
export function canOpen(session: Session): boolean {
  return session.location !== undefined
}

/** Sessions, die nicht in der App laufen, öffnen sich als Leseansicht. */
export function isReadOnly(session: Session): boolean {
  return session.location === 'terminal' || session.location === 'nowhere'
}

/**
 * Ob „Beenden“ geht. `blocked` sagt, warum nicht, obwohl die Session läuft.
 * `undefined`: Sie ist beendet oder ihr Ort unbekannt.
 */
export function stopOption(session: Session): { blocked?: string } | undefined {
  if (runsInBackground(session.location)) return {}
  if (session.location !== 'terminal') return undefined
  // Aus diesen Programmen lässt sich nichts übernehmen.
  const { hostApp } = session
  return {
    blocked: hostApp
      ? `Läuft ${hostAppPhrases[hostApp]}, dort beenden`
      : 'Erst übernehmen, dann beenden'
  }
}

interface NewSessionState {
  request?: NewSessionRequest
  failure?: StartSessionFailure
}

/**
 * Die Terminals dieses Fensters: wo ihre Kacheln sie zeigen und welches davon
 * im Vollbild ist. Auch was sonst den Hauptbereich statt des Rasters füllt.
 */
export const useTerminalsStore = defineStore('terminals', () => {
  /** Sessions mit einem Terminal in diesem Fenster. */
  const openIds = shallowRef<string[]>([])
  /** Die Session im Vollbild. `undefined` heißt: Das Raster ist zu sehen. */
  const activeId = ref<string>()
  /** Die Session in der Leseansicht. Dann sind `activeId` und das Raster leer. */
  const readingId = ref<string>()
  /**
   * Die Datei in der Vorschau, relativ zur Umgebung. Dann sind `activeId` und
   * das Raster leer.
   */
  const previewPath = ref<string>()
  /**
   * Eine neue Session, die gerade startet oder nicht starten konnte. Sie hat
   * noch keine ID und darum weder Kachel noch Terminal einer Session. Die
   * Eingabe aus dem Dialog bleibt für „Erneut versuchen“; beim Schnellstart
   * fehlt sie.
   */
  const newSession = shallowRef<NewSessionState>()
  /** Der Dialog „Neue Session“ ist offen. */
  const dialogOpen = ref(false)
  /** Die Session im Dialog „Umbenennen“. */
  const renameId = ref<string>()
  /** Die Suche nach Dateinamen ist offen. Sie liegt über allem, was zu sehen ist. */
  const searchOpen = ref(false)
  /** Das Vollbild zeigt die neue Session. Dann ist `activeId` leer. */
  const newSessionShown = ref(false)
  /** Nach der ID der Session die Stelle auf ihrer Kachel für das Terminal. */
  const tileSlots = shallowReactive(new Map<string, HTMLElement>())
  /**
   * Terminals ohne Prozess. Sie zeigen ihre Meldung, bis man ihr Vollbild
   * verlässt oder die Session nicht mehr hier läuft.
   */
  const failed = new Set<string>()
  /** Sessions, die gerade fortgesetzt werden. */
  const resuming = shallowReactive(new Set<string>())
  /** Nach der ID der Session, warum das Fortsetzen scheiterte. */
  const resumeFailures = shallowReactive(new Map<string, string>())
  /** Die Sessions, wie `syncWithSessions` sie zuletzt bekommen hat. */
  let lastSessions: Session[] = []
  let following = false

  function remove(sessionId: string): void {
    failed.delete(sessionId)
    openIds.value = openIds.value.filter((id) => id !== sessionId)
    if (activeId.value === sessionId) activeId.value = undefined
  }

  /** Wechselt ins Vollbild einer Session oder mit `undefined` ins Raster. */
  function activate(sessionId: string | undefined): void {
    const left = activeId.value
    // Wer die Leseansicht verlässt, verwirft ihre Meldung.
    if (readingId.value) resumeFailures.delete(readingId.value)
    activeId.value = sessionId
    readingId.value = undefined
    previewPath.value = undefined
    newSessionShown.value = false
    // Wer die Fehlermeldung verlässt, verwirft sie.
    if (newSession.value?.failure !== undefined) newSession.value = undefined
    if (left && left !== sessionId && failed.has(left)) remove(left)
  }

  function add(sessionId: string): void {
    if (!openIds.value.includes(sessionId)) openIds.value = [...openIds.value, sessionId]
  }

  function show(sessionId: string): void {
    add(sessionId)
    activate(sessionId)
  }

  /**
   * Was im Hintergrund läuft, bekommt hier ein Terminal, ohne ins Vollbild zu
   * wechseln. Archivierte haben keine Kachel und werden nicht angehängt.
   */
  function syncWithSessions(sessions: Session[]): void {
    for (const { id, archived, location } of sessions) {
      if (location === 'background' && !archived) add(id)
      // Läuft sie nirgends oder in einem fremden Terminal, zählt der Fehler
      // nicht mehr. Wechselt sie wieder in den Hintergrund, hängt sich die App
      // neu an.
      const gone = location === 'nowhere' || location === 'terminal'
      if (gone && failed.has(id) && activeId.value !== id) remove(id)
    }
    followReading(sessions, lastSessions)
    lastSessions = sessions
  }

  /**
   * Hält die Leseansicht bei ihrer Session. Läuft diese jetzt im Hintergrund,
   * etwa nach `/bg`, kommt ihr Terminal ins Vollbild. `/bg` gibt ihr dabei eine
   * neue ID.
   */
  function followReading(sessions: Session[], previous: Session[]): void {
    const reading = readingId.value
    if (!reading) return
    const renamed = sessions.find(({ replaces }) => replaces?.includes(reading))
    const session = renamed ?? sessions.find(({ id }) => id === reading)
    if (!session) return leaveGone(reading, sessions, previous)
    // Beim Fortsetzen entscheidet `resume`. Seine Meldung bleibt stehen.
    if (!renamed && (resuming.has(reading) || resumeFailures.has(reading))) return
    // *App* heißt hier: Sie war angehängt, bevor ihre alte ID wegfiel, oder ein
    // anderes Fenster war schneller. Dann führt `show` dorthin.
    if (session.location === 'background' || session.location === 'app') show(session.id)
    else if (renamed) read(session.id)
  }

  /**
   * Die Session der Leseansicht ist aus der Liste verschwunden: Endet eine
   * übernommene ohne neuen Turn, gilt wieder ihre frühere ID. Eine Session ganz
   * ohne Nachricht hinterlässt nichts.
   */
  function leaveGone(sessionId: string, sessions: Session[], previous: Session[]): void {
    const gone = previous.find(({ id }) => id === sessionId)
    // Ohne Eintrag davor ist sie nur noch nicht angekommen.
    if (!gone) return
    const earlier = sessions.find(({ id }) => gone.replaces?.includes(id))
    if (earlier) read(earlier.id)
    else back()
  }

  /** Ein anderes Fenster hat die Session zuerst geöffnet. */
  async function leaveToOtherWindow(sessionId: string): Promise<void> {
    const wanted = activeId.value === sessionId
    remove(sessionId)
    if (wanted) await window.minimap.showTerminalElsewhere(sessionId)
  }

  function setTileSlot(sessionId: string, slot: HTMLElement | undefined): void {
    if (slot) tileSlots.set(sessionId, slot)
    else tileSlots.delete(sessionId)
  }

  /** Jede Session ist in der App höchstens einmal offen. */
  async function open(sessionId: string): Promise<void> {
    const here = openIds.value.includes(sessionId)
    if (!here && (await window.minimap.showTerminalElsewhere(sessionId))) return
    show(sessionId)
  }

  function back(): void {
    activate(undefined)
  }

  /** Zeigt den Verlauf der Session zum Lesen, ohne ein Terminal anzuhängen. */
  function read(sessionId: string): void {
    activate(undefined)
    readingId.value = sessionId
  }

  /** Zeigt die Datei im Hauptbereich, statt Raster oder Session. */
  function showFile(path: string): void {
    activate(undefined)
    previewPath.value = path
  }

  /** Öffnet die Session je nach Ort als Leseansicht oder als Terminal. */
  function openSession(session: Session): void {
    if (isReadOnly(session)) read(session.id)
    else void open(session.id)
  }

  /**
   * Setzt eine beendete Session fort und zeigt sie im Vollbild. Scheitert das,
   * zeigt die Leseansicht die Meldung. Wer inzwischen woanders ist, bleibt dort.
   */
  async function resume(sessionId: string): Promise<void> {
    if (resuming.has(sessionId)) return
    resuming.add(sessionId)
    resumeFailures.delete(sessionId)
    const result = await window.minimap
      .resumeSession(sessionId)
      .catch((error: unknown) => ({ outcome: 'failed' as const, failure: String(error) }))
    resuming.delete(sessionId)
    if (result.outcome === 'elsewhere') return
    if (result.outcome === 'failed') {
      // Das Vollbild hat für die Meldung keinen Platz.
      if (activeId.value === sessionId) read(sessionId)
      resumeFailures.set(sessionId, result.failure)
      return
    }
    const wanted = readingId.value === sessionId || activeId.value === sessionId
    // Ein gescheitertes Terminal hat keinen Prozess mehr. Es entsteht neu.
    if (failed.has(sessionId)) {
      remove(sessionId)
      await nextTick()
    }
    add(sessionId)
    if (wanted) activate(sessionId)
  }

  /** Nimmt der Session das Terminal. War sie im Vollbild, kommt die Leseansicht. */
  function showStopped(sessionId: string): void {
    const shown = activeId.value === sessionId
    remove(sessionId)
    if (shown) read(sessionId)
  }

  /** Rückfrage und Meldungen kommen vom Hauptprozess. */
  async function stop({ id, title }: Session): Promise<void> {
    if (!(await window.minimap.stopSession(id, title ?? '–'))) return
    // Ein gescheitertes Terminal hatte kein `attach` mehr, das enden konnte.
    if (openIds.value.includes(id)) showStopped(id)
  }

  /** Öffnet den Dialog „Umbenennen“, wenn das bei der Session gerade geht. */
  function openRename(session: Session): void {
    if (!dialogOpen.value && !renameBlock(session)) renameId.value = session.id
  }

  function closeRename(): void {
    renameId.value = undefined
  }

  /** Zeigt das Rechtsklick-Menü der Kachel, nur mit dem, was gerade geht. */
  function showMenu(session: Session): void {
    const entries: SessionMenuEntry[] = []
    const add = (action: SessionMenuEntry['action'], label: string, enabled = true): void => {
      entries.push({ action, label, enabled })
    }
    if (canOpen(session) || openIds.value.includes(session.id)) add('open', 'Öffnen')
    // Wie ✎: gesperrt steht der Grund dabei.
    const blocked = renameBlock(session)
    add('rename', blocked ? `Umbenennen: ${blocked}` : 'Umbenennen', !blocked)
    if (session.location === 'nowhere') add('resume', 'Fortsetzen', !resuming.has(session.id))
    const stoppable = stopOption(session)
    if (stoppable) add('stop', stoppable.blocked ?? 'Beenden', !stoppable.blocked)
    window.minimap.showSessionMenu(session.id, entries)
  }

  /** Führt aus, was im Menü gewählt wurde, nach dem heutigen Stand. */
  function choose({ sessionId, action }: SessionMenuChoice): void {
    const session = lastSessions.find(({ id }) => id === sessionId)
    if (!session) return
    if (action === 'stop') void stop(session)
    else if (action === 'rename') openRename(session)
    else if (action === 'resume') {
      // In der Leseansicht ist auch die Meldung zu sehen, falls es scheitert.
      read(sessionId)
      void resume(sessionId)
    } else openSession(session)
  }

  function showNewSession(state: NewSessionState): void {
    activate(undefined)
    newSession.value = state
    newSessionShown.value = true
  }

  function isStarting(): boolean {
    return !!newSession.value && newSession.value.failure === undefined
  }

  /**
   * Startet eine neue Session und zeigt sie im Vollbild, mit `request` aus dem
   * Dialog, ohne als Schnellstart. Läuft schon ein Start, kommt nur er wieder
   * nach vorn.
   */
  async function startNewSession(request?: NewSessionRequest): Promise<void> {
    // Der offene Dialog startet nur über sich selbst. Während „Umbenennen“
    // offen ist, wechselt nichts darunter.
    if (dialogOpen.value || renameId.value) return
    closeSearch()
    if (isStarting()) return showNewSession(newSession.value!)
    showNewSession({ request })
    const result = await window.minimap
      .startSession(request)
      .catch((error: unknown) => ({ ok: false as const, failure: String(error) }))
    // Auch wenn man inzwischen woanders ist: Sonst ginge der Fehler verloren.
    if (!result.ok) return showNewSession({ request, failure: result })
    const wanted = newSessionShown.value
    newSession.value = undefined
    // Vielleicht hat sie schon ein Terminal, weil sie im Hintergrund läuft.
    add(result.sessionId)
    if (wanted) activate(result.sessionId)
  }

  /** „Erneut versuchen“: mit derselben Eingabe wie beim gescheiterten Start. */
  function retryNewSession(): Promise<void> {
    return startNewSession(newSession.value?.request)
  }

  /**
   * Öffnet den Dialog über dem Raster. Während eines Starts zeigt die App nur
   * diesen: Eine Eingabe ließe sich dann nicht abschicken.
   */
  function openDialog(): void {
    if (dialogOpen.value || renameId.value) return
    closeSearch()
    if (isStarting()) return showNewSession(newSession.value!)
    back()
    dialogOpen.value = true
  }

  /**
   * Über einem Dialog öffnet sich die Suche nicht. Nicht jeden kennt dieser
   * Stand, etwa den Hinweis zum Übernehmen. Darum zählt, was im Dokument steht.
   */
  function openSearch(): void {
    if (dialogOpen.value || renameId.value || document.querySelector('dialog:modal')) return
    searchOpen.value = true
  }

  function closeSearch(): void {
    searchOpen.value = false
  }

  function closeDialog(): void {
    dialogOpen.value = false
  }

  /** Startet mit der Eingabe aus dem Dialog. */
  function submitDialog(request: NewSessionRequest): void {
    closeDialog()
    void startNewSession(request)
  }

  function fail(sessionId: string): void {
    failed.add(sessionId)
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  function follow(): void {
    if (following) return
    following = true
    // Ein anderes Fenster hat hierher geführt. Die Session soll zu sehen sein.
    window.minimap.onShowTerminal((sessionId) => {
      closeSearch()
      show(sessionId)
    })
    window.minimap.onFileSearchRequested(openSearch)
    window.minimap.onNewSessionRequested(() => void startNewSession())
    window.minimap.onNewSessionDialogRequested(openDialog)
    window.minimap.onSessionMenuChosen(choose)
    window.minimap.onTerminalExit(({ sessionId, exitCode, stopping }) => {
      if (sessionId.startsWith(workspaceTrustTerminalPrefix)) return
      if (stopping) showStopped(sessionId)
      // Ohne Fehler: getrennt mit Ctrl+Z oder die Session ist beendet.
      else if (exitCode === 0) remove(sessionId)
      else fail(sessionId)
    })
  }

  return {
    openIds,
    activeId,
    readingId,
    previewPath,
    showFile,
    openSession,
    stop,
    showMenu,
    resume,
    resuming,
    resumeFailures,
    newSession,
    newSessionShown,
    startNewSession,
    retryNewSession,
    dialogOpen,
    openDialog,
    closeDialog,
    submitDialog,
    searchOpen,
    openSearch,
    closeSearch,
    renameId,
    openRename,
    closeRename,
    tileSlots,
    open,
    back,
    fail,
    follow,
    syncWithSessions,
    leaveToOtherWindow,
    setTileSlot
  }
})
