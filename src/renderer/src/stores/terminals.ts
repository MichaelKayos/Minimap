import { defineStore } from 'pinia'
import { computed, nextTick, ref, shallowReactive, shallowRef, watch } from 'vue'
import { attachLimitFor, attachQueue, type AttachRank } from '../attach-queue'
import type { NewSessionRequest } from '../../../shared/new-session'
import type { SessionProgress, StopPhase } from '../../../shared/session-progress'
import type { TerminalSize } from '../../../shared/terminal'
import {
  renameBlock,
  runsInBackground,
  type Session,
  type SessionMenuChoice,
  type SessionMenuEntry,
  type StopQuestion
} from '../../../shared/session'
import { api } from '../app/api'
import { confirmsInTerminal, unexpected, type Failure } from '../../../shared/failure'
import { m } from '../i18n'
import { insertTarget } from '../insert-target'
import { errorText } from '../readable-error'
import { reconnects } from '../reconnect'
import { titleOf } from '../status'
import { useEditingStore } from './editing'
import { useStartupStore } from './startup'
import * as split from '../split-view'
import type { Half, Side } from '../split-view'
import * as steps from '../start-steps'

/** Ist der Ort bekannt, geht die Session auf: als Terminal oder als Leseansicht. */
export function canOpen(session: Session): boolean {
  return session.location !== undefined
}

/** Sessions, die nicht in der App laufen, öffnen sich als Leseansicht. */
function isReadOnly(session: Session): boolean {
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
  const words = m().environment.stop
  return { blocked: hostApp ? words.blockedByHostApp(hostApp) : words.takeOverFirst }
}

interface NewSessionState {
  requestId: number
  request?: NewSessionRequest | undefined
  failure?: Failure
  /** Der Start läuft in einem Terminal, in dem Claude Code selbst nach einer Bestätigung fragt. */
  inTerminal?: boolean
  /** Die Schritte bis hierher. Mit der ID gehen sie an `builds`. */
  build: steps.Build
  /** Aus einem Ticket gestartet: Erst nach dem Start wird es verknüpft. */
  ticket?: TicketLink | undefined
}

/** Ergebnis von `startInBackground`. */
type BackgroundStart =
  | { kind: 'started'; sessionId: string }
  | { kind: 'failed'; message: string }
  /** Claude Code will eine Bestätigung: Der Start ist im Vollbild, dort fragt es. */
  | { kind: 'confirm' }
  /** Ein Dialog ist offen oder ein anderer Start läuft im Vollbild: Nichts gestartet. */
  | { kind: 'busy' }

/** Welches Ticket eine neue Session bekommt und in welche Spalte es dabei wechselt. */
export interface TicketLink {
  path: string
  stage?: string | undefined
}

/**
 * Womit der Dialog „Neue Session“ beginnt: für ein Ticket, oder nur mit einem
 * Prompt aus einer Vorlage ohne Feature (session-templates/07 und 08).
 */
export interface DialogPreset {
  name: string
  prompt: string
  ticket?: {
    path: string
    /** „#03“ */
    label: string
    /** Die Zielspalte aus der Konfiguration, falls das Ticket dorthin kann. */
    moveTo?: { id: string; title: string } | undefined
    defaultMove: boolean
    alreadyLinked: boolean
    /** Was die Session tut (`sessionPhase`): Name des Starts („Triagieren“) und ein Satz dazu. */
    phase?: { action: string; explain: string } | undefined
  }
  /** Ohne Ticket-Block mit einem Ticket verknüpfen, wie der Start aus „Neues Feature“ (session-templates/11). */
  link?: TicketLink | undefined
}

interface PendingStop {
  requestId: number
  title: string
  phase: StopPhase
}

/**
 * Die Terminals dieses Fensters: wo ihre Kacheln sie zeigen und welches davon
 * im Vollbild ist. Auch was sonst den Hauptbereich statt des Rasters füllt.
 */
export const useTerminalsStore = defineStore('terminals', () => {
  const editing = useEditingStore()
  /** Ohne Claude Code öffnen Start und Fortsetzen das Fenster zur Fehlerbehebung (app-rahmen/32). */
  const startup = useStartupStore()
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
  /**
   * Nach der ID der Session ihr Aufbau bis zum ersten ruhigen Bild. Das
   * Terminal trägt ihn ein, solange es lebt (`start-steps.ts`).
   */
  const builds = shallowReactive(new Map<string, steps.Build>())
  /** Nach der ID: wie oft das Terminal neu verbunden wurde. Ein neuer Wert baut es neu. */
  const attempts = shallowReactive(new Map<string, number>())
  /** Sessions, deren Terminal nach einem Absturz schon von selbst neu anhängt. */
  /** Wann ein Terminal zuletzt von selbst neu verbunden hat. */
  const reconnectedAt = new Map<string, number>()
  let reconnectNoticeShown = false
  /**
   * Ein Hinweis im Fenster, etwa warum die Ansicht wechselte, oder eine Meldung
   * des Hauptprozesses (U8) mit dem, was das System sagte, als `detail`.
   */
  const notice = shallowRef<{ text: string; detail?: string | undefined }>()
  /** Liegt die Maus auf den Hinweisen, bleiben sie stehen. */
  let noticesHeld = false
  const noticeTimer = expiring(() => (notice.value = undefined), 10_000)

  function showNotice(text: string, detail?: string): void {
    notice.value = { text, detail }
    noticeTimer.restart()
  }

  function closeNotice(): void {
    noticeTimer.cancel()
    notice.value = undefined
    releaseIfEmpty()
  }

  /**
   * Verschwindet der letzte Hinweis per Klick, verschwindet die Leiste mit der
   * Maus darauf, ohne `mouseleave`: Spätere Hinweise liefen sonst nie ab (Nachlauf 02).
   */
  function releaseIfEmpty(): void {
    if (!notice.value && !stopNotice.value && !pendingStops.size) noticesHeld = false
  }
  const pendingStops = shallowReactive(new Map<string, PendingStop>())
  /** Nach dem Beenden: mit `sessionId`, damit „Fortsetzen“ im Hinweis weiß, welche. */
  const stopNotice = shallowRef<{ sessionId: string; title: string; success: boolean }>()
  let requestId = 0
  const stopNoticeTimer = expiring(() => (stopNotice.value = undefined), 5_000)

  /**
   * Ein Hinweis, der nach `ms` verschwindet, außer die Maus liegt darauf: Dann
   * läuft die Zeit erst ab, wenn sie geht.
   */
  function expiring(clear: () => void, ms: number) {
    let timer: ReturnType<typeof setTimeout> | undefined
    const cancel = (): void => clearTimeout(timer)
    const restart = (): void => {
      cancel()
      if (!noticesHeld) timer = setTimeout(clear, ms)
    }
    return { restart, cancel }
  }

  /** Die Maus liegt auf den Hinweisen (`true`) oder ging wieder (`false`). */
  function holdNotices(held: boolean): void {
    noticesHeld = held
    for (const [shown, timer] of [[notice.value, noticeTimer], [stopNotice.value, stopNoticeTimer]] as const) {
      if (!shown) continue
      if (held) timer.cancel()
      else timer.restart()
    }
  }

  /** „Fortsetzen“ im Hinweis „Session beendet“. */
  function undoStop(): void {
    const shown = stopNotice.value
    if (!shown?.success) return
    stopNoticeTimer.cancel()
    stopNotice.value = undefined
    releaseIfEmpty()
    void resume(shown.sessionId)
  }
  /** Rückfragen vor dem Beenden, die erste ist zu sehen. */
  const stopQuestions = shallowRef<StopQuestion[]>([])
  const stopQuestion = computed(() => stopQuestions.value[0])
  /** Der Dialog „Neue Session“ ist offen. */
  const dialogOpen = ref(false)
  /** Vorbelegung des Dialogs, solange er für ein Ticket offen ist. */
  const dialogPreset = shallowRef<DialogPreset>()
  /** Verknüpft eine gestartete Session mit ihrem Ticket (Workflow-Board). */
  let linkTicket: ((link: TicketLink, sessionId: string) => void) | undefined
  function onTicketSessionStarted(link: (link: TicketLink, sessionId: string) => void): void {
    linkTicket = link
  }
  /** Die Session im Dialog „Umbenennen“. */
  const renameId = ref<string>()
  /**
   * Die erste Hälfte ist die Session oder Datei von `activeId`, `readingId`
   * und `previewPath`. Die zweite liegt in `splitView.second`.
   */
  const splitView = ref<split.SplitView>(split.whole)
  /** Was gerade zum Rand gezogen wird: eine Datei aus dem Baum oder eine Session aus dem Popup. */
  const dragging = ref<'file' | 'session'>()
  /** Das Popup mit dem Raster. Beim Ziehen bleibt es unsichtbar im Dokument, bis das Ziehen endet. */
  const picker = ref<'closed' | 'open' | 'dragging'>('closed')
  let dragTimer: ReturnType<typeof setTimeout> | undefined
  /** Die Suche nach Dateinamen ist offen. Sie liegt über allem, was zu sehen ist. */
  const searchOpen = ref(false)
  /** Randzonen gibt es nur, wenn genau eine Session oder Datei den Hauptbereich füllt. */
  const zonesShown = computed(
    () =>
      !!dragging.value &&
      (!!activeId.value || !!readingId.value || !!previewPath.value) &&
      !splitView.value.second
  )
  /** Wo die Hälften liegen und ob die freie erst das Ziel ist. */
  const layout = computed(() => split.placement(splitView.value))
  /** Wie breit die linke und die rechte Hälfte sind, in Prozent. */
  const shares = computed(() => split.shares(splitView.value))
  /**
   * Der Teiler wird gerade gezogen. Solange passen die Terminals ihre Größe nur
   * gedrosselt an, damit die PTY nicht bei jedem Pixel eine neue bekommt.
   */
  const dividerMoving = ref(false)
  /** Das Terminal der ersten Hälfte bekommt die Tastatur. */
  const primaryHasKeys = computed(() => splitView.value.active === 'primary')
  /** Die Datei in der zweiten Hälfte. */
  const secondPath = computed(() => {
    const content = splitView.value.second?.content
    return content?.kind === 'file' ? content.path : undefined
  })
  /** Die Session in der zweiten Hälfte, als Terminal oder als Leseansicht. */
  const secondSession = computed(() => {
    const content = splitView.value.second?.content
    return content?.kind === 'session' ? content : undefined
  })
  /** Das Terminal der zweiten Hälfte. */
  const secondTerminalId = computed(() =>
    secondSession.value?.reading ? undefined : secondSession.value?.id
  )
  const pickerOpen = computed(() => picker.value !== 'closed')

  /**
   * Führt `run` aus, sobald die Dateien in den Hälften es zulassen: gleich, wenn
   * nichts ungespeichert ist, sonst nach der Rückfrage. Mit „Abbrechen“ geschieht
   * nichts. Nur Wege, die der Nutzer geht, fragen; was sich von selbst ergibt, nicht.
   */
  function leaving(halves: Half[], run: () => void): void {
    if (!editing.hasUnsaved(halves)) return run()
    void editing.confirmLeave(halves).then((allowed) => {
      if (allowed) run()
    })
  }
  const allHalves: Half[] = ['primary', 'secondary']
  /** Die Hälfte, die ein neu geöffneter Inhalt ersetzt. */
  const activeHalf = (): Half => (splitView.value.second ? splitView.value.active : 'primary')

  /** Ob das Terminal der Session die Tastatur bekommt: ungeteilt immer, sonst die aktive Hälfte. */
  function hasKeys(sessionId: string): boolean {
    if (!splitView.value.second) return true
    return splitView.value.active === (secondTerminalId.value === sessionId ? 'secondary' : 'primary')
  }
  /**
   * Die Terminals, die gerade Eingaben annehmen: im Vollbild, mit laufendem
   * `claude attach`. Nach der ID der Session, wie sie Text einfügen.
   */
  const insertables = shallowReactive(new Map<string, (text: string) => void>())
  /** Die Session, in die „In Session einfügen“ einfügt, falls es eine gibt. */
  const insertTargetId = computed(() =>
    insertTarget(
      splitView.value,
      { primary: activeId.value, secondary: secondTerminalId.value },
      new Set(insertables.keys())
    )
  )
  /** Fügt Text wie beim Einfügen aus der Zwischenablage ein. `false`: Es gibt kein Ziel mehr. */
  function insertText(text: string): boolean {
    const id = insertTargetId.value
    const insert = id === undefined ? undefined : insertables.get(id)
    if (!insert) return false
    insert(text)
    return true
  }
  /** Das Terminal der Session nimmt Eingaben an. */
  function setInsertable(sessionId: string, insert: (text: string) => void): void {
    insertables.set(sessionId, insert)
  }
  /** Es nimmt keine mehr an. Nur wenn noch `insert` eingetragen ist, nicht das eines anderen. */
  function clearInsertable(sessionId: string, insert: (text: string) => void): void {
    if (insertables.get(sessionId) === insert) insertables.delete(sessionId)
  }
  /** Das Vollbild zeigt die neue Session. Dann ist `activeId` leer. */
  const newSessionShown = ref(false)
  /** Nach der ID der Session die Stelle auf ihrer Kachel für das Terminal. */
  const tileSlots = shallowReactive(new Map<string, HTMLElement>())
  /** Die Sessions des Rasters in ihrer Reihenfolge, wie die Ansicht sie zeigt. */
  const tileOrder = shallowRef<string[]>([])
  /** Kacheln, die gerade im sichtbaren Teil des Rasters liegen. */
  const visibleTiles = shallowReactive(new Set<string>())
  /**
   * Terminals, die noch warten, bis sie anhängen dürfen (`attach-queue.ts`).
   * Nach `turnKey`: Ein neu verbundenes Terminal ist ein anderes als das alte.
   */
  const waitingTurns = shallowReactive(new Set<string>())

  /** Vollbild und Hälften zuerst, dann sichtbare Kacheln im Raster, dann der Rest. */
  function attachRank(key: string): AttachRank {
    const sessionId = key.slice(0, key.lastIndexOf('#'))
    if (sessionId === activeId.value || sessionId === secondTerminalId.value) return [0]
    const index = tileOrder.value.indexOf(sessionId)
    const place = index < 0 ? tileOrder.value.length : index
    return visibleTiles.has(sessionId) ? [1, place] : [2, place]
  }
  const attachTurns = attachQueue(attachLimitFor(api.host), attachRank, (key, waiting) => {
    if (waiting) waitingTurns.add(key)
    else waitingTurns.delete(key)
  })
  watch([activeId, secondTerminalId, tileOrder, () => [...visibleTiles]], () => attachTurns.update())

  /** Wofür ein Terminal in der Warteschlange steht: Session und Versuch. */
  function turnKey(sessionId: string, attempt: number): string {
    return `${sessionId}#${attempt}`
  }
  /** Das Terminal darf anhängen, sobald es dran ist. */
  function attachTurn(key: string): Promise<void> {
    return new Promise((start) => attachTurns.request(key, start))
  }
  /** Erstes Stück Ausgabe, gescheitert oder weg: Das nächste Terminal ist dran. */
  function attachDone(key: string): void {
    attachTurns.release(key)
  }
  /** Wartet die Session mit ihrem Terminal noch aufs Anhängen? */
  function waitsForTurn(sessionId: string): boolean {
    return waitingTurns.has(turnKey(sessionId, attempts.get(sessionId) ?? 0))
  }
  function setTileOrder(sessionIds: string[]): void {
    tileOrder.value = sessionIds
  }
  function setTileVisible(sessionId: string, visible: boolean): void {
    if (visible) visibleTiles.add(sessionId)
    else visibleTiles.delete(sessionId)
  }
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
  let switchRequest = 0

  function remove(sessionId: string): void {
    failed.delete(sessionId)
    openIds.value = openIds.value.filter((id) => id !== sessionId)
    // Endet die Session der zweiten Hälfte, bleibt die erste als Vollbild.
    if (secondTerminalId.value === sessionId) {
      splitView.value = split.whole
      return
    }
    if (activeId.value !== sessionId) return
    activeId.value = undefined
    // Endet die Session der ersten Hälfte, bleibt die andere als Vollbild.
    const second = splitView.value.second
    splitView.value = split.whole
    if (second) promoteContent(second.content)
  }

  /** Die zweite Hälfte wird zur einzigen Ansicht. Ohne Teilung, die erste ist schon frei. */
  function promoteContent(content: split.Content): void {
    if (content.kind === 'file') {
      // Die Datei bekommt eine neue Ansicht und behält ihre Änderungen.
      editing.carry('secondary')
      previewPath.value = content.path
    } else if (content.reading) readingId.value = content.id
    else activeId.value = content.id
  }

  /** Eine Session, die eine Hälfte verlassen hat, verwirft ihre Fehlermeldung. */
  function dropFailed(sessionId: string | undefined): void {
    if (sessionId && failed.has(sessionId) && activeId.value !== sessionId) remove(sessionId)
  }

  /**
   * Wechselt ins Vollbild einer Session oder mit `undefined` ins Raster. Das
   * hebt eine Teilung auf, außer `keepSplit`: Dann ersetzt es die erste Hälfte.
   */
  function activate(sessionId: string | undefined, keepSplit = false): void {
    const left = activeId.value
    const leftSecond = keepSplit ? undefined : split.secondSessionId(splitView.value)
    if (!keepSplit) splitView.value = split.whole
    // Wer die Leseansicht verlässt, verwirft ihre Meldung.
    if (readingId.value) resumeFailures.delete(readingId.value)
    activeId.value = sessionId
    readingId.value = undefined
    previewPath.value = undefined
    newSessionShown.value = false
    // Wer die Fehlermeldung verlässt, verwirft sie.
    if (newSession.value?.failure !== undefined) newSession.value = undefined
    if (left && left !== sessionId && failed.has(left)) remove(left)
    if (leftSecond !== sessionId) dropFailed(leftSecond)
  }

  function add(sessionId: string): void {
    if (!openIds.value.includes(sessionId)) openIds.value = [...openIds.value, sessionId]
  }

  function show(sessionId: string): void {
    const view = splitView.value
    // Jede Session ist höchstens einmal offen: Ist sie schon in einer Hälfte, wird diese aktiv.
    if (view.second && secondSession.value?.id === sessionId) {
      add(sessionId)
      return activateHalf('secondary')
    }
    if (view.second && activeId.value === sessionId) {
      add(sessionId)
      return activateHalf('primary')
    }
    // Nur die aktive Hälfte wechselt.
    leaving([activeHalf()], () => {
      add(sessionId)
      if (!view.second) activate(sessionId)
      else if (view.active === 'secondary') {
        const previous = split.secondSessionId(view)
        splitView.value = split.replaceSecond(view, {
          kind: 'session',
          id: sessionId,
          reading: false
        })
        dropFailed(previous)
      } else activate(sessionId, true)
    })
  }

  /**
   * Was im Hintergrund läuft, bekommt hier ein Terminal, ohne ins Vollbild zu
   * wechseln. Archivierte haben keine Kachel und werden nicht angehängt.
   */
  function syncWithSessions(sessions: Session[]): void {
    followRenamed(sessions)
    for (const { id, archived, location } of sessions) {
      if (location === 'background' && !archived) add(id)
      // Läuft sie nirgends oder in einem fremden Terminal, zählt der Fehler
      // nicht mehr. Wechselt sie wieder in den Hintergrund, hängt sich die App
      // neu an.
      const gone = location === 'nowhere' || location === 'terminal'
      if (gone && failed.has(id) && activeId.value !== id) remove(id)
    }
    followReading(sessions, lastSessions)
    followSecondReading(sessions)
    lastSessions = sessions
  }

  /**
   * Hält offene Terminals bei ihrer Session, wenn diese eine neue ID bekommt,
   * etwa nach `/clear`. Kachel, Vollbild und Hälfte gehen an die neue ID über.
   * Deren `attach` löst das alte ab. Dessen Ende zählt dann nicht mehr.
   */
  function followRenamed(sessions: Session[]): void {
    for (const old of openIds.value) {
      const renamed = sessions.find(({ id, replaces }) => id !== old && replaces?.includes(old))
      if (renamed) moveTerminal(old, renamed.id)
    }
  }

  function moveTerminal(old: string, next: string): void {
    const ids = openIds.value
    openIds.value = ids.includes(next) ? ids.filter((id) => id !== old) : ids.map((id) => (id === old ? next : id))
    failed.delete(old)
    if (activeId.value === old) activeId.value = next
    if (secondTerminalId.value === old) {
      splitView.value = split.replaceSecond(splitView.value, { kind: 'session', id: next, reading: false })
    }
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
    if (runsInBackground(session.location)) {
      add(session.id)
      activate(session.id, !!splitView.value.second)
    } else if (renamed) read(session.id, !!splitView.value.second)
  }

  /** Wie `followReading`, für die Leseansicht in der zweiten Hälfte. */
  function followSecondReading(sessions: Session[]): void {
    const second = secondSession.value
    if (!second?.reading) return
    const renamed = sessions.find(({ replaces }) => replaces?.includes(second.id))
    const session = renamed ?? sessions.find(({ id }) => id === second.id)
    if (!session) return
    if (!renamed && (resuming.has(second.id) || resumeFailures.has(second.id))) return
    const running = session.location === 'background' || session.location === 'app'
    if (running) add(session.id)
    if (running || renamed) {
      splitView.value = split.replaceSecond(splitView.value, {
        kind: 'session',
        id: session.id,
        reading: !running
      })
    }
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
    if (earlier) read(earlier.id, !!splitView.value.second)
    else if (splitView.value.second) closeHalf('primary')
    else back()
  }

  /** Ein anderes Fenster hat die Session zuerst geöffnet. */
  async function leaveToOtherWindow(sessionId: string): Promise<void> {
    const wanted = activeId.value === sessionId || secondTerminalId.value === sessionId
    remove(sessionId)
    if (wanted) await api.terminal.showElsewhere(sessionId)
  }

  function setTileSlot(sessionId: string, slot: HTMLElement | undefined): void {
    if (slot) tileSlots.set(sessionId, slot)
    else tileSlots.delete(sessionId)
  }

  /** Jede Session ist in der App höchstens einmal offen. */
  async function open(sessionId: string, stillWanted = (): boolean => true): Promise<void> {
    const here = openIds.value.includes(sessionId)
    if (!here && (await api.terminal.showElsewhere(sessionId))) return
    if (stillWanted()) show(sessionId)
  }

  function back(): void {
    activate(undefined)
  }

  /** Zurück ins Raster: Beide Hälften gehen. */
  function backToGrid(): void {
    leaving(allHalves, back)
  }

  /** Zeigt den Verlauf der Session zum Lesen, ohne ein Terminal anzuhängen. */
  function read(sessionId: string, keepSplit = false): void {
    activate(undefined, keepSplit)
    readingId.value = sessionId
  }

  /** Zeigt die Datei im Hauptbereich, statt Raster oder Session. */
  function showFile(path: string): void {
    const half = activeHalf()
    const shown = half === 'primary' ? previewPath.value : secondPath.value
    // Dieselbe Datei in der Hälfte bleibt, wie sie ist.
    if (shown === path) return showFileNow(path)
    leaving([half], () => showFileNow(path))
  }

  function showFileNow(path: string): void {
    const opened = split.openInActive(splitView.value, path)
    if (!opened.primary) {
      const previous = split.secondSessionId(splitView.value)
      splitView.value = opened.view
      dropFailed(previous)
      return
    }
    // Die erste Hälfte wechselt zur Datei, die zweite bleibt.
    activate(undefined, !!opened.view.second)
    previewPath.value = path
  }

  /**
   * „Daneben öffnen“: die Datei in der zweiten Hälfte, ohne zu ziehen (U20).
   * Zeigt der Hauptbereich nichts, öffnet sie sich dort.
   */
  function showFileBeside(path: string): void {
    if (!(activeId.value || readingId.value || previewPath.value)) return showFile(path)
    if (!splitView.value.second) {
      splitView.value = split.drop(splitView.value, 'right', { kind: 'file', path })
      return
    }
    const previous = split.secondSessionId(splitView.value)
    splitView.value = split.activate(split.replaceSecond(splitView.value, { kind: 'file', path }), 'secondary')
    dropFailed(previous)
  }

  /** Das zuletzt gezeigte Menü eines Eintrags, mit dem, was es einfügen würde. */
  let entryMenu:
    | { path: string; mention: string | undefined; targets: string[]; sessionFiles: { path: string; mention: string }[] }
    | undefined

  /**
   * Das Menü einer Datei oder eines Ordners, aus dem Explorer oder der Kopfzeile
   * der Vorschau. `mention`: was „In Session einfügen“ einfügt; fehlt es, ist
   * der Eintrag aus. `targets`: was „Löschen …“ löscht, ohne Angabe nur der
   * Eintrag (dateien/24). `sessionFiles`: was „Neue Session mit Datei…“
   * erwähnt (`sessionFiles` in `mention.ts`); ohne Angabe oder leer fehlt
   * der Eintrag (session-templates/08 und 10).
   */
  function showEntryMenu(
    path: string,
    mention: string | undefined,
    canOpenBeside: boolean,
    { targets = [path], sessionFiles = [] }: { targets?: string[]; sessionFiles?: { path: string; mention: string }[] } = {}
  ): void {
    entryMenu = { path, mention, targets, sessionFiles }
    void api.explorer.showMenu({
      path,
      canInsert: mention !== undefined && insertTargetId.value !== undefined,
      canOpenBeside,
      newSession: sessionFiles.length > 0,
      ...(sessionFiles.length > 0 ? { newSessionFiles: sessionFiles.length } : {})
    })
  }

  /**
   * „Neue Session mit Datei…“ (session-templates/08): Die Auswahl der Vorlagen
   * für eine Session ohne Feature ist offen, mit dieser Datei. Danach öffnet
   * sich „Neue Session“ mit dem Prompt.
   */
  const fileSession = shallowRef<{ paths: string[]; mention: string }>()

  /**
   * Liest die Dateien selbst aus dem Menü, nicht über `entryMenuTargets`: Die
   * Ziele von „Löschen …“ enthalten auch Ordner (session-templates/10).
   */
  function entryNewSessionChosen(path: string): void {
    if (entryMenu?.path !== path || !entryMenu.sessionFiles.length) return
    const files = entryMenu.sessionFiles
    entryMenu = undefined
    fileSession.value = { paths: files.map((file) => file.path), mention: files.map((file) => file.mention).join(' ') }
  }

  function closeFileSession(): void {
    fileSession.value = undefined
  }

  /** Beim Wählen kann das Terminal schon weg sein: dieselbe Prüfung wie beim Ziehen. */
  function entryInsertChosen(path: string): void {
    if (entryMenu?.path !== path || entryMenu.mention === undefined) return
    const { mention } = entryMenu
    entryMenu = undefined
    insertText(`${mention} `)
  }

  /** Was „Löschen …“ im zuletzt gezeigten Menü löscht, falls es das Menü zu `path` war. */
  function entryMenuTargets(path: string): string[] | undefined {
    if (entryMenu?.path !== path) return undefined
    const { targets } = entryMenu
    entryMenu = undefined
    return targets
  }

  /**
   * Schließt die Hälften mit gelöschten Dateien, ohne zu fragen: Die Rückfrage
   * zum Löschen hat Ungespeichertes schon genannt (dateien/24).
   */
  function closeDeletedFiles(gone: (path: string) => boolean): void {
    if (secondPath.value !== undefined && gone(secondPath.value)) closeHalfNow('secondary')
    if (previewPath.value === undefined || !gone(previewPath.value)) return
    if (splitView.value.second) closeHalfNow('primary')
    else activate(undefined)
  }

  function entryBesideChosen(path: string): void {
    if (entryMenu?.path !== path) return
    entryMenu = undefined
    showFileBeside(path)
  }

  /** Eine Datei aus dem Baum wird gezogen. Die Randzonen zeigen sich erst danach. */
  function fileDragStarted(): void {
    // Im selben Zug Zonen einzublenden, bricht das Ziehen im Browser ab.
    dragTimer = setTimeout(() => (dragging.value = 'file'), 0)
  }

  /**
   * Eine Session aus dem Popup wird gezogen. Das Popup verschwindet erst danach
   * und bleibt im Dokument: Verschwände die Quelle, käme ihr Ende nicht an.
   */
  function sessionDragStarted(): void {
    dragTimer = setTimeout(() => {
      dragging.value = 'session'
      picker.value = 'dragging'
    }, 0)
  }

  function fileDragEnded(): void {
    clearTimeout(dragTimer)
    dragging.value = undefined
    if (picker.value === 'dragging') picker.value = 'closed'
    splitView.value = split.hover(splitView.value, undefined)
  }

  /** Das Popup mit dem Raster öffnet sich, solange nichts geteilt ist. */
  function openPicker(): void {
    if (splitView.value.second || dialogOpen.value || renameId.value || searchOpen.value) return
    if (activeId.value || readingId.value || previewPath.value) picker.value = 'open'
  }

  function closePicker(): void {
    if (picker.value === 'open') picker.value = 'closed'
  }

  /** Eine Datei schwebt über einer Randzone, oder `undefined`: über keiner mehr. */
  function hoverEdge(side: Side | undefined): void {
    if (zonesShown.value) splitView.value = split.hover(splitView.value, side)
  }

  /** Loslassen in einer Randzone: Die Datei öffnet sich in der freien Hälfte. */
  function dropAtEdge(side: Side, dropped: { path: string } | { sessionId: string }): void {
    if (zonesShown.value) {
      if ('path' in dropped) {
        splitView.value = split.drop(splitView.value, side, { kind: 'file', path: dropped.path })
      } else openSessionAtEdge(side, dropped.sessionId)
    }
    fileDragEnded()
  }

  /** Eine Session aus dem Popup: wie beim Klick auf die Kachel, Leseansicht oder Terminal. */
  function openSessionAtEdge(side: Side, sessionId: string): void {
    const session = lastSessions.find(({ id }) => id === sessionId)
    if (
      !session ||
      sessionId === (activeId.value ?? readingId.value) ||
      !(canOpen(session) || openIds.value.includes(sessionId))
    ) {
      return
    }
    const reading = isReadOnly(session)
    if (!reading) add(sessionId)
    splitView.value = split.drop(splitView.value, side, { kind: 'session', id: sessionId, reading })
  }

  /** Dieselbe Teilung wie beim Ziehen, für eine gewählte Seite im Popup. */
  function chooseSessionAtEdge(side: Side, sessionId: string): void {
    if (picker.value !== 'open' || splitView.value.second) return
    closePicker()
    openSessionAtEdge(side, sessionId)
  }

  function activateHalf(half: Half): void {
    splitView.value = split.activate(splitView.value, half)
  }

  /** Der Teiler steht jetzt bei `left` Prozent der Breite, von links gemessen. */
  function moveDivider(left: number): void {
    splitView.value = split.resize(splitView.value, left)
  }

  function setDividerMoving(moving: boolean): void {
    dividerMoving.value = moving
  }

  /** ✕ einer Hälfte: Die andere wird wieder Vollbild. */
  function closeHalf(half: Half): void {
    leaving([half], () => closeHalfNow(half))
  }

  function closeHalfNow(half: Half): void {
    const closed = split.close(splitView.value, half)
    if (closed.promote?.kind === 'file') editing.carry('secondary')
    // Rückt die zweite Hälfte nach, behält sie ihre Meldung.
    const previous = half === 'secondary' ? split.secondSessionId(splitView.value) : undefined
    splitView.value = closed.view
    dropFailed(previous)
    if (closed.promote?.kind === 'file') showFileNow(closed.promote.path)
    else if (closed.promote) {
      if (closed.promote.reading) {
        const failure = resumeFailures.get(closed.promote.id)
        read(closed.promote.id)
        if (failure) resumeFailures.set(closed.promote.id, failure)
      } else activate(closed.promote.id)
    }
  }

  /** Öffnet die Session je nach Ort als Leseansicht oder als Terminal. */
  function openSession(session: Session): void {
    // Die Leseansicht löst eine Teilung auf, das Terminal ersetzt die aktive Hälfte.
    if (isReadOnly(session)) leaving(allHalves, () => read(session.id))
    else void open(session.id)
  }

  /** Der Wechsel in der Leiste behält die zweite Hälfte und den Teiler. */
  async function switchSession(session: Session): Promise<void> {
    const request = ++switchRequest
    const view = splitView.value
    if (session.id === (activeId.value ?? readingId.value)) return activateHalf('primary')
    if (session.id === secondSession.value?.id) return activateHalf('secondary')
    if (!isReadOnly(session)) {
      const currentSession = activeId.value ?? readingId.value
      const currentFile = previewPath.value
      await open(session.id, () =>
        request === switchRequest &&
        splitView.value === view &&
        (activeId.value ?? readingId.value) === currentSession &&
        previewPath.value === currentFile
      )
    } else if (view.active === 'secondary' && view.second) {
      leaving(['secondary'], () => {
        const previous = split.secondSessionId(view)
        splitView.value = split.replaceSecond(view, {
          kind: 'session',
          id: session.id,
          reading: true
        })
        if (previous) resumeFailures.delete(previous)
        dropFailed(previous)
      })
    } else leaving(['primary'], () => read(session.id, !!view.second))
  }

  /**
   * Setzt eine beendete Session fort und zeigt sie im Vollbild. Scheitert das,
   * zeigt die Leseansicht die Meldung. Wer inzwischen woanders ist, bleibt dort.
   */
  async function resume(sessionId: string): Promise<void> {
    if (resuming.has(sessionId) || !startup.requireClaude()) return
    resuming.add(sessionId)
    resumeFailures.delete(sessionId)
    const result = await api.sessions
      .resume(sessionId)
      .catch((error: unknown) => ({ outcome: 'failed' as const, failure: unexpected(errorText(error)) }))
    resuming.delete(sessionId)
    if (result.outcome === 'elsewhere') return
    if (result.outcome === 'failed') {
      // Das Vollbild hat für die Meldung keinen Platz.
      if (activeId.value === sessionId) read(sessionId, !!splitView.value.second)
      resumeFailures.set(sessionId, result.failure.message)
      return
    }
    const secondReading = secondSession.value?.reading && secondSession.value.id === sessionId
    const wanted = readingId.value === sessionId || activeId.value === sessionId
    // Ein gescheitertes Terminal hat keinen Prozess mehr. Es entsteht neu.
    if (failed.has(sessionId)) {
      remove(sessionId)
      await nextTick()
    }
    add(sessionId)
    if (secondReading) {
      splitView.value = split.replaceSecond(splitView.value, {
        kind: 'session',
        id: sessionId,
        reading: false
      })
    }
    if (wanted) activate(sessionId, !!splitView.value.second)
  }

  /** Nimmt der Session das Terminal. War sie im Vollbild, kommt die Leseansicht. */
  function showStopped(sessionId: string): void {
    if (activeId.value === sessionId) read(sessionId, !!splitView.value.second)
    else if (secondTerminalId.value === sessionId) {
      splitView.value = split.replaceSecond(splitView.value, { kind: 'session', id: sessionId, reading: true })
    }
    remove(sessionId)
  }

  /** Rückfrage und Meldungen kommen vom Hauptprozess. */
  async function stop(session: Session): Promise<void> {
    const { id } = session
    if (pendingStops.has(id)) return
    const pending: PendingStop = { requestId: ++requestId, title: titleOf(session), phase: 'checking' }
    pendingStops.set(id, pending)
    let success: boolean
    try {
      if (!(await api.sessions.stop({ sessionId: id, title: pending.title, requestId: pending.requestId }))) return
      // Ein gescheitertes Terminal hatte kein `attach` mehr, das enden konnte.
      if (openIds.value.includes(id)) showStopped(id)
      success = true
    } catch {
      success = false
    } finally {
      pendingStops.delete(id)
    }
    stopNotice.value = { sessionId: id, title: pending.title, success }
    stopNoticeTimer.restart()
  }

  /** Beantwortet die sichtbare Rückfrage. Danach kommt die nächste. */
  function answerStop(confirmed: boolean): void {
    const [question, ...rest] = stopQuestions.value
    if (!question) return
    stopQuestions.value = rest
    api.sessions.answerStop({ requestId: question.requestId, confirmed })
  }

  /** Öffnet den Dialog „Umbenennen“, wenn das bei der Session gerade geht. */
  function openRename(session: Session): void {
    if (!dialogOpen.value && !stopQuestion.value && !renameBlock(session, m())) renameId.value = session.id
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
    const words = m().environment.sessionMenu
    if (canOpen(session) || openIds.value.includes(session.id)) add('open', words.open)
    // Wie ✎: gesperrt steht der Grund dabei.
    const blocked = renameBlock(session, m())
    add('rename', blocked ? words.renameBlocked(blocked) : words.rename, !blocked)
    if (session.location === 'nowhere') add('resume', words.resume, !resuming.has(session.id))
    const stoppable = stopOption(session)
    if (stoppable) add('stop', stoppable.blocked ?? words.stop, !stoppable.blocked && !pendingStops.has(session.id))
    api.sessions.showMenu({ sessionId: session.id, entries })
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
  function startNewSession(request?: NewSessionRequest, ticket?: TicketLink): Promise<void> {
    if (!startup.requireClaude()) return Promise.resolve()
    return new Promise((resolve) => {
      leaving(allHalves, () => resolve(startNewSessionNow(request, ticket)))
    })
  }

  async function startNewSessionNow(request?: NewSessionRequest, ticket?: TicketLink): Promise<void> {
    // Der offene Dialog startet nur über sich selbst. Während „Umbenennen“
    // offen ist, wechselt nichts darunter.
    if (dialogOpen.value || renameId.value) return
    closeSearch()
    if (isStarting()) return showNewSession(newSession.value!)
    const state: NewSessionState = {
      requestId: ++requestId, request, ticket, build: steps.startBuild(performance.now(), request)
    }
    showNewSession(state)
    await launch(state)
  }

  /** Startet und zeigt danach die Session oder den Fehler. */
  async function launch(state: NewSessionState, terminal?: TerminalSize): Promise<void> {
    const result = await api.newSession
      .start({ request: state.request, requestId: state.requestId, terminal })
      .catch((error: unknown) => ({ ok: false as const, failure: unexpected(errorText(error)) }))
    const current = newSession.value?.requestId === state.requestId ? newSession.value : state
    // Verlangt Claude Code eine Bestätigung, geht es gleich ins Terminal: Dort
    // fragt es selbst. Scheitert schon der Start im Terminal, bleibt der Fehler.
    // Wie ein Fehler kommt die Frage nach vorn, auch wenn man woanders ist. Der
    // Schritt „Session gestartet“ läuft dabei weiter.
    if (!result.ok && confirmsInTerminal(result.failure) && !terminal && newSession.value?.requestId === state.requestId) {
      return showNewSession({ ...current, requestId: ++requestId, inTerminal: true })
    }
    // Auch wenn man inzwischen woanders ist: Sonst ginge der Fehler verloren.
    if (!result.ok) {
      const build = steps.fail(current.build, result.failure.message, performance.now())
      return showNewSession({ ...current, inTerminal: false, failure: result.failure, build })
    }
    const wanted = newSessionShown.value
    // Die Schritte bleiben stehen: Das Terminal setzt sie fort, auch eines, das
    // die Session schon im Hintergrund angehängt hat.
    builds.set(result.sessionId, steps.continueWith(current.build, builds.get(result.sessionId), performance.now()))
    newSession.value = undefined
    // Vielleicht hat sie schon ein Terminal, weil sie im Hintergrund läuft.
    add(result.sessionId)
    if (wanted) activate(result.sessionId)
    // Erst jetzt: Abbruch oder Fehler lassen das Ticket, wie es ist.
    if (current.ticket) linkTicket?.(current.ticket, result.sessionId)
  }

  /**
   * Startet eine Session, ohne die Ansicht zu wechseln (workflow-board/39): Das
   * Board bleibt, die Session kommt ins Raster und nach dem Start ans Ticket.
   * Verlangt Claude Code eine Bestätigung, kommt der Start doch ins Vollbild,
   * weil es dort selbst fragt (`confirm`). Läuft gerade ein Start im Vollbild
   * oder ist ein Dialog offen, bleibt es bei dem: `busy`.
   */
  async function startInBackground(request: NewSessionRequest, ticket?: TicketLink): Promise<BackgroundStart> {
    const state: NewSessionState = {
      requestId: ++requestId, request, ticket, build: steps.startBuild(performance.now(), request)
    }
    const result = await api.newSession
      .start({ request, requestId: state.requestId })
      .catch((error: unknown) => ({ ok: false as const, failure: unexpected(errorText(error)) }))
    if (!result.ok) {
      if (!confirmsInTerminal(result.failure)) return { kind: 'failed', message: result.failure.message }
      if (dialogOpen.value || renameId.value || isStarting()) return { kind: 'busy' }
      const now = performance.now()
      const build = steps.reach(steps.startBuild(now, request), 'started', now)
      showNewSession({ requestId: ++requestId, request, ticket, inTerminal: true, build })
      return { kind: 'confirm' }
    }
    builds.set(result.sessionId, steps.continueWith(state.build, builds.get(result.sessionId), performance.now()))
    add(result.sessionId)
    if (ticket) linkTicket?.(ticket, result.sessionId)
    return { kind: 'started', sessionId: result.sessionId }
  }

  /**
   * „In Minimap bestätigen“: derselbe Start noch einmal, diesmal in einem
   * Terminal im Vollbild. Claude Code fragt dort selbst, der Nutzer antwortet.
   * Los geht es, sobald das Terminal seine Größe kennt (`startInTerminal`).
   */
  function confirmNewSession(): void {
    const failed = newSession.value
    if (!failed?.failure || !confirmsInTerminal(failed.failure) || dialogOpen.value || renameId.value) return
    const now = performance.now()
    const build = steps.reach(steps.startBuild(now, failed.request), 'started', now)
    showNewSession({ requestId: ++requestId, request: failed.request, ticket: failed.ticket, inTerminal: true, build })
  }

  function startInTerminal(size: TerminalSize): void {
    const state = newSession.value
    if (state?.inTerminal && !state.failure) void launch(state, size)
  }

  /** Bringt die startende oder gescheiterte neue Session ins Vollbild. */
  function showStarting(): void {
    if (newSession.value) showNewSession(newSession.value)
  }

  const typeAheadKeys = steps.typeAheadKeysFor(api.host)

  /** Ändert das vorab Getippte: ohne `sessionId` das der neuen Session ohne ID. */
  function changeTyped(sessionId: string | undefined, change: (typed: string) => string): void {
    if (sessionId === undefined) {
      const state = newSession.value
      if (!state || state.failure) return
      const typed = change(state.build.typed)
      if (typed !== state.build.typed) newSession.value = { ...state, build: { ...state.build, typed } }
      return
    }
    const build = builds.get(sessionId)
    if (!build || build.failure !== undefined) return
    const typed = change(build.typed)
    if (typed !== build.typed) builds.set(sessionId, { ...build, typed })
  }

  /**
   * Eine Taste auf den Schritten vor dem ersten Bild: ohne `sessionId` für die
   * neue Session ohne ID. Strg+V (macOS: Cmd+V) fügt die Zwischenablage ein.
   */
  function typeAhead(key: KeyboardEvent, sessionId?: string): void {
    if (steps.isPasteKey(key, typeAheadKeys)) {
      key.preventDefault()
      void api.clipboard.readText().then((text) => {
        if (text) changeTyped(sessionId, (typed) => steps.addTyped(typed, text))
      })
      return
    }
    changeTyped(sessionId, (typed) => steps.typeAhead(typed, key, typeAheadKeys))
  }

  /**
   * Was das Terminal vor dem ersten Bild schickt: in den Puffer, nur Antworten
   * des Terminals gibt es zurück, sie gehen gleich an die Session.
   */
  function typeEarly(sessionId: string, data: string, shown: boolean): string | undefined {
    const build = builds.get(sessionId)
    if (!build) return data
    const { typed, send } = steps.routeInput(shown, build.typed, data)
    if (typed !== build.typed) builds.set(sessionId, { ...build, typed })
    return send
  }

  /** Das Terminal beginnt: ohne Aufbau vom Start sind es nur seine beiden Schritte. */
  function buildStarted(sessionId: string): void {
    if (!builds.has(sessionId)) builds.set(sessionId, steps.attachBuild(performance.now()))
  }

  /**
   * Das Terminal meldet seinen Schritt: erste Ausgabe, Wecken, das Bild steht,
   * gescheitert. Nur das Terminal des laufenden Versuchs: Das eines älteren
   * endet womöglich erst nach `retryAttach` und träfe sonst den neuen Aufbau.
   */
  function buildProgress(
    sessionId: string,
    event: 'output' | 'waking' | 'service' | 'turn' | 'settled' | { failure: string },
    attempt: number
  ): void {
    const build = builds.get(sessionId)
    if (!build || (attempts.get(sessionId) ?? 0) !== attempt) return
    const now = performance.now()
    if (event === 'output') builds.set(sessionId, steps.reach(build, 'drawing', now))
    // Weckt `claude` die Session, ist der Dienst schon da.
    else if (event === 'waking') builds.set(sessionId, { ...build, waking: true, service: false })
    else if (event === 'service') builds.set(sessionId, { ...build, service: true })
    // Die Session ist an der Reihe: Erst jetzt läuft die Uhr von „Terminal wird verbunden“ (T15).
    else if (event === 'turn') builds.set(sessionId, steps.startClock(build, 'connecting', now))
    else if (event === 'settled') {
      builds.set(sessionId, steps.finish(build, now))
    }
    else builds.set(sessionId, steps.fail(build, event.failure, now))
  }

  /** Was vor dem ersten Bild getippt wurde, einmal. */
  function takeTyped(sessionId: string): string {
    const build = builds.get(sessionId)
    if (!build?.typed) return ''
    builds.set(sessionId, { ...build, typed: '' })
    return build.typed
  }

  /** Das Terminal ist weg: Sein Aufbau gilt nicht mehr. */
  function buildEnded(sessionId: string, attempt: number): void {
    // Das Terminal eines älteren Versuchs geht erst, wenn der neue schon da ist (T2).
    if ((attempts.get(sessionId) ?? 0) === attempt) builds.delete(sessionId)
  }

  /** „Erneut versuchen“ am Terminal: Es entsteht neu und verbindet sich noch einmal. */
  function retryAttach(sessionId: string): void {
    failed.delete(sessionId)
    builds.set(sessionId, steps.attachBuild(performance.now()))
    attempts.set(sessionId, (attempts.get(sessionId) ?? 0) + 1)
  }

  /** „Erneut versuchen“: mit derselben Eingabe wie beim gescheiterten Start. */
  function retryNewSession(): Promise<void> {
    return startNewSessionNow(newSession.value?.request, newSession.value?.ticket)
  }

  /**
   * Öffnet den Dialog über dem Raster. Während eines Starts zeigt die App nur
   * diesen: Eine Eingabe ließe sich dann nicht abschicken.
   */
  function openDialog(preset?: DialogPreset): void {
    if (dialogOpen.value || renameId.value || stopQuestion.value || !startup.requireClaude()) return
    leaving(allHalves, () => openDialogNow(preset))
  }

  function openDialogNow(preset?: DialogPreset): void {
    if (dialogOpen.value || renameId.value || stopQuestion.value) return
    closeSearch()
    if (isStarting()) return showNewSession(newSession.value!)
    back()
    dialogPreset.value = preset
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
    dialogPreset.value = undefined
  }

  /** Startet mit der Eingabe aus dem Dialog, für ein Ticket mit `ticket`. */
  function submitDialog(request: NewSessionRequest, ticket?: TicketLink): void {
    closeDialog()
    void startNewSession(request, ticket)
  }

  function fail(sessionId: string): void {
    failed.add(sessionId)
  }

  function showProgress(progress: SessionProgress): void {
    if (progress.kind === 'start') {
      const state = newSession.value
      if (state?.requestId === progress.requestId && !state.failure) {
        const build = steps.reach(state.build, steps.stepOfPhase[progress.phase], performance.now())
        newSession.value = { ...state, build }
      }
    } else {
      const state = pendingStops.get(progress.sessionId)
      if (state?.requestId === progress.requestId) {
        pendingStops.set(progress.sessionId, { ...state, phase: progress.phase })
      }
    }
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  function follow(): void {
    if (following) return
    following = true
    // Ein anderes Fenster hat hierher geführt. Die Session soll zu sehen sein.
    api.terminal.onShow((sessionId) => {
      closeSearch()
      show(sessionId)
    })
    api.search.onRequested(openSearch)
    api.newSession.onRequested(() => void startNewSession())
    api.newSession.onDialogRequested(() => openDialog())
    api.explorer.onInsertChosen(entryInsertChosen)
    api.explorer.onBesideChosen(entryBesideChosen)
    api.explorer.onNewSessionChosen(entryNewSessionChosen)
    api.sessions.onMenuChosen(choose)
    api.sessions.onProgress(showProgress)
    api.sessions.onStopQuestion((question) => {
      closeSearch()
      stopQuestions.value = [...stopQuestions.value, question]
    })
    api.terminal.onExit(({ sessionId, exitCode, stopping }) => {
      if (stopping) showStopped(sessionId)
      // Ohne Fehler: getrennt mit Ctrl+Z oder die Session ist beendet. War sie
      // im Vollbild, sagt ein Hinweis im Raster, warum die Ansicht wechselte.
      else if (exitCode === 0) {
        const shown = activeId.value === sessionId || secondTerminalId.value === sessionId
        remove(sessionId)
        if (shown) {
          const title = titleOf(lastSessions.find(({ id }) => id === sessionId))
          showNotice(m().environment.terminal.endedHere(title))
        }
      } else if (reconnects(exitCode, reconnectedAt.get(sessionId), Date.now())) {
        // Der Prozess der Terminals war weg: von selbst neu anhängen (T9), höchstens einmal je Minute.
        reconnectedAt.set(sessionId, Date.now())
        if (!reconnectNoticeShown) {
          reconnectNoticeShown = true
          showNotice(m().environment.terminal.reconnected)
        }
        retryAttach(sessionId)
      } else fail(sessionId)
    })
  }

  /**
   * Eine Canvas-Hälfte mit ungeschriebenen Änderungen fragt, bevor ihre Ansicht verschwindet. `true`:
   * weiter. Gesperrt sind nur die Wege des Nutzers, die den Hauptbereich wechseln (unten in `return`).
   */
  const leaveGuards = new Map<Half, () => Promise<boolean>>()
  /** Ob die Ansicht mit Wächter gerade Ungespeichertes hat, ohne zu fragen; etwa für die Rückfrage beim Löschen. */
  const unsavedChecks = new Map<Half, () => boolean>()
  function registerLeaveGuard(half: Half, guard: () => Promise<boolean>, unsaved?: () => boolean): void {
    leaveGuards.set(half, guard)
    if (unsaved) unsavedChecks.set(half, unsaved)
    else unsavedChecks.delete(half)
  }
  function unregisterLeaveGuard(half: Half, guard: () => Promise<boolean>): void {
    if (leaveGuards.get(half) !== guard) return
    leaveGuards.delete(half)
    unsavedChecks.delete(half)
  }
  /** Eine Ansicht mit Wächter, etwa eine Canvas, hat in dieser Hälfte Ungespeichertes. */
  function hasGuardedUnsaved(half: Half): boolean {
    return unsavedChecks.get(half)?.() ?? false
  }
  async function mayLeave(halves: Half[]): Promise<boolean> {
    for (const half of halves) if (!((await leaveGuards.get(half)?.()) ?? true)) return false
    return true
  }
  // Auch Fenster schließen und App beenden fragen die Canvas, nicht nur die Wege im Hauptbereich.
  editing.addLeaveCheck(() => mayLeave(['primary', 'secondary']))
  /**
   * Ohne Wächter läuft `fn` sofort. Das Versprechen erfüllt sich, wenn `fn` gelaufen ist oder der Wächter
   * abgelehnt hat: Wer danach den Fokus setzt, wartet darauf.
   */
  function guarded<A extends unknown[]>(fn: (...args: A) => void, halves: Half[] = ['primary', 'secondary']): (...args: A) => Promise<void> {
    return (...args) => {
      if (!halves.some((half) => leaveGuards.has(half))) {
        fn(...args)
        return Promise.resolve()
      }
      return mayLeave(halves).then((ok) => {
        if (ok) fn(...args)
      })
    }
  }
  function guardedAsync<A extends unknown[]>(fn: (...args: A) => Promise<void>): (...args: A) => Promise<void> {
    return async (...args) => {
      if (leaveGuards.size > 0 && !(await mayLeave(['primary', 'secondary']))) return
      await fn(...args)
    }
  }

  return {
    openIds,
    activeId,
    secondPath,
    secondSession,
    secondTerminalId,
    hasKeys,
    insertTargetId,
    insertText,
    setInsertable,
    clearInsertable,
    dragging,
    picker,
    pickerOpen,
    openPicker,
    closePicker,
    chooseSessionAtEdge,
    sessionDragStarted,
    readingId,
    previewPath,
    showFile: guarded(showFile),
    registerLeaveGuard,
    unregisterLeaveGuard,
    hasGuardedUnsaved,
    showEntryMenu,
    fileSession,
    entryNewSessionChosen,
    closeFileSession,
    entryMenuTargets,
    closeDeletedFiles,
    splitView,
    layout,
    shares,
    dividerMoving,
    moveDivider,
    setDividerMoving,
    zonesShown,
    primaryHasKeys,
    fileDragStarted,
    fileDragEnded,
    hoverEdge,
    dropAtEdge,
    /** „Daneben öffnen“ im Session-Baum (sessions/42). */
    openSessionAtEdge,
    /** Eine Wahl wie aus dem Menü der Kachel, etwa „Fortsetzen“ im Session-Baum. */
    choose,
    activateHalf,
    closeHalf: guarded(closeHalf),
    openSession: guarded(openSession),
    switchSession: guardedAsync(switchSession),
    stop,
    pendingStops,
    stopQuestion,
    answerStop,
    stopNotice,
    holdNotices,
    undoStop,
    showMenu,
    resume,
    resuming,
    resumeFailures,
    newSession,
    newSessionShown,
    startNewSession,
    startInBackground,
    retryNewSession,
    confirmNewSession,
    startInTerminal,
    showStarting,
    typeAhead,
    builds,
    attempts,
    buildStarted,
    buildProgress,
    takeTyped,
    typeEarly,
    buildEnded,
    retryAttach,
    dialogOpen,
    dialogPreset,
    onTicketSessionStarted,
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
    open: guardedAsync(open),
    back: guarded(backToGrid),
    fail,
    follow,
    syncWithSessions,
    leaveToOtherWindow,
    show,
    notice,
    showNotice,
    closeNotice,
    setTileSlot,
    turnKey,
    waitsForTurn,
    attachTurn,
    attachDone,
    setTileOrder,
    setTileVisible
  }
})
