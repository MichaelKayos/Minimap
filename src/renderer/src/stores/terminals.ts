import { defineStore } from 'pinia'
import { nextTick, shallowReactive, shallowRef, watch } from 'vue'
import { attachLimitFor, attachQueue, type AttachRank } from '../attach-queue'
import type { NewSessionRequest } from '../../../shared/new-session'
import { runsInBackground, type Session } from '../../../shared/session'
import { api } from '../app/api'
import { unexpected, type Failure } from '../../../shared/failure'
import { m } from '../i18n'
import { latest } from '../latest'
import { readingOf, terminalOf } from '../main-view'
import { errorText } from '../readable-error'
import { reconnects } from '../reconnect'
import { titleOf } from '../status'
import { useDialogsStore, type TicketLink } from './dialogs'
import { useEditingStore } from './editing'
import { useNoticesStore } from './notices'
import { useLeaveGuardsStore } from './leave-guards'
import { useStartupStore } from './startup'
import { useViewStore } from './view'
import type { PaneId } from '../../../shared/pane'
import type { Content, Pane } from '../layout'
import type { Side } from '../main-view'
import * as steps from '../start-steps'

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
  const words = m().environment.stop
  return { blocked: hostApp ? words.blockedByHostApp(hostApp) : words.takeOverFirst }
}

/** Die neue Session ohne ID: ihr Start, ihr Aufbau und ihr Fehler (`stores/new-session.ts`). */
export interface NewSessionState {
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

/**
 * Die Terminals dieses Fensters: welche Sessions eines haben, in welcher
 * Reihenfolge sie anhängen und ihr Aufbau, auch der der neuen Session. Was der
 * Hauptbereich zeigt, hält `stores/view.ts` (technik/136); die Wege dorthin,
 * die ein Terminal betreffen, gehen hier durch.
 */
export const useTerminalsStore = defineStore('terminals', () => {
  const editing = useEditingStore()
  /** Ohne Claude Code öffnen Start und Fortsetzen das Fenster zur Fehlerbehebung (app-rahmen/32). */
  const startup = useStartupStore()
  const view = useViewStore()
  const notices = useNoticesStore()
  const dialogs = useDialogsStore()
  /** Sessions mit einem Terminal in diesem Fenster. */
  const openIds = shallowRef<string[]>([])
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
  /** Wann ein Terminal zuletzt von selbst neu verbunden hat. */
  const reconnectedAt = new Map<string, number>()
  let reconnectNoticeShown = false
  const guards = useLeaveGuardsStore()
  const { leaving } = guards

  /** Die Sessions des Rasters in ihrer Reihenfolge, wie die Ansicht sie zeigt. */
  const tileOrder = shallowRef<string[]>([])
  /** Kacheln, die gerade im sichtbaren Teil des Rasters liegen. */
  const visibleTiles = shallowReactive(new Set<string>())
  /**
   * Terminals, die noch warten, bis sie anhängen dürfen (`attach-queue.ts`).
   * Nach `turnKey`: Ein neu verbundenes Terminal ist ein anderes als das alte.
   */
  const waitingTurns = shallowReactive(new Set<string>())

  /** Die Felder zuerst, dann sichtbare Kacheln im Raster, dann der Rest. */
  function attachRank(key: string): AttachRank {
    const sessionId = key.slice(0, key.lastIndexOf('#'))
    if (sessionId === view.activeId || sessionId === view.besideTerminalId) return [0]
    const index = tileOrder.value.indexOf(sessionId)
    const place = index < 0 ? tileOrder.value.length : index
    return visibleTiles.has(sessionId) ? [1, place] : [2, place]
  }
  const attachTurns = attachQueue(attachLimitFor(api.host), attachRank, (key, waiting) => {
    if (waiting) waitingTurns.add(key)
    else waitingTurns.delete(key)
  })
  watch(
    [() => view.activeId, () => view.besideTerminalId, tileOrder, () => [...visibleTiles]],
    () => attachTurns.update()
  )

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
  const nextSwitch = latest()

  /** Die Session, wie `syncWithSessions` sie zuletzt bekommen hat. */
  function known(sessionId: string): Session | undefined {
    return lastSessions.find(({ id }) => id === sessionId)
  }

  function remove(sessionId: string): void {
    failed.delete(sessionId)
    openIds.value = openIds.value.filter((id) => id !== sessionId)
    // Endet die Session im Feld daneben, bleibt das ältere als Vollbild.
    const { base, beside } = view
    if (beside && view.besideTerminalId === sessionId) return view.dispatch({ type: 'close', pane: beside.id })
    if (view.activeId !== sessionId) return
    // Endet die Session im älteren Feld, bleibt das andere als Vollbild.
    // Die Datei bekommt eine neue Ansicht und behält ihre Änderungen.
    if (beside?.content?.kind === 'file') editing.carry(beside.id)
    view.dispatch(beside && base ? { type: 'close', pane: base.id } : { type: 'leave' })
  }

  /** Eine Session, die ein Feld verlassen hat, verwirft ihre Fehlermeldung. */
  function dropFailed(sessionId: string | undefined): void {
    if (sessionId && failed.has(sessionId) && view.activeId !== sessionId) remove(sessionId)
  }

  /**
   * Was das ältere Feld verlassen hat, verwirft seine Meldung: die
   * Leseansicht die des Fortsetzens, ein gescheitertes Terminal sich selbst.
   */
  function forgetBase(left: Content | undefined): void {
    if (left?.kind !== 'session') return
    if (left.reading) resumeFailures.delete(left.id)
    else if (left.id !== view.activeId && failed.has(left.id)) remove(left.id)
  }

  /**
   * Das ältere Feld zeigt `content`, oder mit `undefined` geht das Vollbild
   * (`leave` in `main-view.ts`). Das hebt eine Teilung auf, außer `keepSplit`.
   */
  function showBase(content: Content | undefined, keepSplit = false): void {
    const left = view.base?.content
    const leftBeside = keepSplit ? undefined : view.besideSession?.id
    // Wer die Fehlermeldung verlässt, verwirft sie.
    if (newSession.value?.failure !== undefined) newSession.value = undefined
    view.dispatch(content ? { type: 'show', content, keepSplit } : { type: 'leave' })
    forgetBase(left)
    if (leftBeside !== terminalOf(content)) dropFailed(leftBeside)
  }

  /** Wechselt ins Vollbild einer Session, mit `keepSplit` nur im älteren Feld. */
  function activate(sessionId: string, keepSplit = false): void {
    showBase({ kind: 'session', id: sessionId, reading: false }, keepSplit)
  }

  /** Zeigt den Verlauf der Session zum Lesen, ohne ein Terminal anzuhängen. */
  function read(sessionId: string, keepSplit = false): void {
    showBase({ kind: 'session', id: sessionId, reading: true }, keepSplit)
  }

  function back(): void {
    showBase(undefined)
  }

  /** Das Feld daneben zeigt `content`, falls geteilt ist. */
  function replaceBeside(content: Content): void {
    if (view.beside) view.dispatch({ type: 'replace', pane: view.beside.id, content })
  }

  /** Das Feld daneben zeigt `content`; seine Session davor verwirft ihre Fehlermeldung. */
  function showBeside(content: Content): void {
    const previous = view.besideSession?.id
    replaceBeside(content)
    if (previous !== (content.kind === 'session' ? content.id : undefined)) dropFailed(previous)
  }

  function add(sessionId: string): void {
    if (!openIds.value.includes(sessionId)) openIds.value = [...openIds.value, sessionId]
  }
  // Zeigt ein Feld ein Terminal, gibt es das Terminal, auch wenn Zurück oder Vor die Ansicht setzten.
  watch(
    [() => view.activeId, () => view.besideTerminalId],
    (ids) => {
      for (const id of ids) if (id) add(id)
    },
    { flush: 'sync' }
  )

  /** Das aktive Feld, als Bereich für die Rückfrage. */
  const activeScope = (): PaneId[] => (view.activePane === undefined ? [] : [view.activePane])

  /** Das Feld daneben ist das aktive. */
  const besideActive = (): boolean => !!view.beside && view.activePane === view.beside.id

  function show(sessionId: string): void {
    const { base, beside } = view
    // Jede Session ist höchstens einmal offen: Ist sie schon in einem Feld, wird dieses aktiv.
    if (beside && view.besideSession?.id === sessionId) {
      add(sessionId)
      return view.activate(beside.id)
    }
    if (beside && view.activeId === sessionId) {
      add(sessionId)
      return view.activate(base?.id)
    }
    // Nur das aktive Feld wechselt.
    leaving(activeScope(), () => {
      add(sessionId)
      if (besideActive()) showBeside({ kind: 'session', id: sessionId, reading: false })
      else activate(sessionId, true)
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
      if (gone && failed.has(id) && view.activeId !== id) remove(id)
    }
    followReadings(sessions)
    lastSessions = sessions
  }

  /** Lesende Felder folgen ihrer Session auf die neue ID, etwa nach `/clear`. */
  function followReadings(sessions: Session[]): void {
    const { base, beside } = view
    followReading(readingOf(base?.content), true, sessions, lastSessions)
    followReading(readingOf(beside?.content), false, sessions, lastSessions)
  }

  /**
   * Hält offene Terminals bei ihrer Session, wenn diese eine neue ID bekommt,
   * etwa nach `/clear`. Kachel und Feld gehen an die neue ID über.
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
    view.dispatch({ type: 'follow', from: old, to: next })
  }

  /**
   * Hält die Leseansicht eines Feldes bei ihrer Session. Läuft diese jetzt im
   * Hintergrund, etwa nach `/bg`, kommt ihr Terminal ins Feld. `/bg` gibt
   * ihr dabei eine neue ID.
   */
  function followReading(reading: string | undefined, isBase: boolean, sessions: Session[], previous: Session[]): void {
    if (!reading) return
    const renamed = sessions.find(({ replaces }) => replaces?.includes(reading))
    const session = renamed ?? sessions.find(({ id }) => id === reading)
    if (!session) return isBase ? leaveGone(reading, sessions, previous) : undefined
    // Beim Fortsetzen entscheidet `resume`. Seine Meldung bleibt stehen.
    if (!renamed && (resuming.has(reading) || resumeFailures.has(reading))) return
    moveReading(isBase, session, !!renamed)
  }

  /**
   * Die Leseansicht des Feldes zeigt jetzt `session`: als Terminal, wenn sie
   * läuft, sonst unter ihrer neuen ID. *App* heißt hier: Sie war angehängt,
   * bevor ihre alte ID wegfiel, oder ein anderes Fenster war schneller. Dann
   * führt `show` dorthin.
   */
  function moveReading(isBase: boolean, session: Session, renamed: boolean): void {
    const running = runsInBackground(session.location)
    if (!running && !renamed) return
    if (running) add(session.id)
    const content: Content = { kind: 'session', id: session.id, reading: !running }
    if (isBase) showBase(content, true)
    else replaceBeside(content)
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
    if (earlier) read(earlier.id, true)
    else if (view.isSplit) closePane(view.base?.id)
    else back()
  }

  /** Ein anderes Fenster hat die Session zuerst geöffnet. */
  async function leaveToOtherWindow(sessionId: string): Promise<void> {
    const wanted = view.activeId === sessionId || view.besideTerminalId === sessionId
    remove(sessionId)
    if (wanted) await api.terminal.showElsewhere(sessionId)
  }

  /** Jede Session ist in der App höchstens einmal offen. */
  async function open(sessionId: string, stillWanted = (): boolean => true): Promise<void> {
    const here = openIds.value.includes(sessionId)
    if (!here && (await api.terminal.showElsewhere(sessionId))) return
    if (stillWanted()) show(sessionId)
  }

  /** Zurück ins Raster: Alle Felder gehen. */
  function backToGrid(): void {
    leaving('all', back)
  }

  /** Zeigt die Datei im Hauptbereich, statt Raster oder Session. */
  function showFile(path: string): void {
    const shown = view.contentOf(view.activePane)
    // Dieselbe Datei im Feld bleibt, wie sie ist.
    if (shown?.kind === 'file' && shown.path === path) return showFileNow(path)
    leaving(activeScope(), () => showFileNow(path))
  }

  /** Die Datei im aktiven Feld; das andere bleibt. */
  function showFileNow(path: string): void {
    const content: Content = { kind: 'file', path }
    if (besideActive()) showBeside(content)
    else showBase(content, true)
  }

  /**
   * „Daneben öffnen“: die Datei im Feld daneben, ohne zu ziehen (U20).
   * Zeigt der Hauptbereich nichts, öffnet sie sich dort.
   */
  function showFileBeside(path: string): void {
    if (!view.base) return showFile(path)
    const content: Content = { kind: 'file', path }
    if (!view.isSplit) return view.dispatch({ type: 'split', side: 'right', content })
    showBeside(content)
    view.activate(view.beside?.id)
  }

  /**
   * Schließt die Felder mit gelöschten Dateien, ohne zu fragen: Die Rückfrage
   * zum Löschen hat Ungespeichertes schon genannt (dateien/24).
   */
  function closeDeletedFiles(gone: (path: string) => boolean): void {
    if (view.besidePath !== undefined && gone(view.besidePath)) closePaneNow(view.beside?.id)
    if (view.previewPath === undefined || !gone(view.previewPath)) return
    if (view.isSplit) closePaneNow(view.base?.id)
    else back()
  }

  /** Eine Session neben dem Vollbild: wie beim Klick auf die Kachel, Leseansicht oder Terminal. */
  function openSessionAtEdge(side: Side, sessionId: string): void {
    const session = known(sessionId)
    if (
      !session ||
      sessionId === (view.activeId ?? view.readingId) ||
      !(canOpen(session) || openIds.value.includes(sessionId))
    ) {
      return
    }
    const reading = isReadOnly(session)
    if (!reading) add(sessionId)
    view.dispatch({ type: 'split', side, content: { kind: 'session', id: sessionId, reading } })
  }

  /** ✕ eines Feldes: Das andere wird wieder Vollbild. */
  function closePane(pane: PaneId | undefined): void {
    if (pane !== undefined) leaving([pane], () => closePaneNow(pane))
  }

  function closePaneNow(pane: PaneId | undefined): void {
    const { base, beside } = view
    if (!base || !beside) return
    if (pane === base.id) return closeBaseNow(base, beside)
    if (pane !== beside.id) return
    view.dispatch({ type: 'close', pane })
    const left = beside.content
    dropFailed(left?.kind === 'session' ? left.id : undefined)
  }

  /** ✕ des älteren Feldes: Das daneben rückt an seinen Platz und behält seine Meldung. */
  function closeBaseNow(base: Pane, beside: Pane): void {
    // Rückt eine Datei nach, bekommt sie eine neue Ansicht und behält ihre Änderungen.
    if (beside.content?.kind === 'file') editing.carry(beside.id)
    view.dispatch({ type: 'close', pane: base.id })
    forgetBase(base.content)
  }

  /** Öffnet die Session je nach Ort als Leseansicht oder als Terminal. */
  function openSession(session: Session): void {
    // Die Leseansicht löst eine Teilung auf, das Terminal ersetzt das aktive Feld.
    if (isReadOnly(session)) leaving('all', () => read(session.id))
    else void open(session.id)
  }

  /** Der Wechsel in der Leiste behält das Feld daneben und den Teiler. */
  async function switchSession(session: Session): Promise<void> {
    const isLatest = nextSwitch()
    const before = view.view
    if (session.id === (view.activeId ?? view.readingId)) return view.activate(view.base?.id)
    if (session.id === view.besideSession?.id) return view.activate(view.beside?.id)
    if (!isReadOnly(session)) {
      return open(session.id, () => isLatest() && view.view === before)
    }
    if (!besideActive()) return leaving(activeScope(), () => read(session.id, true))
    leaving(activeScope(), () => {
      const previous = view.besideSession?.id
      showBeside({ kind: 'session', id: session.id, reading: true })
      if (previous) resumeFailures.delete(previous)
    })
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
      if (view.activeId === sessionId) read(sessionId, true)
      resumeFailures.set(sessionId, result.failure.message)
      return
    }
    const besideReading = view.besideSession?.reading && view.besideSession.id === sessionId
    const wanted = view.readingId === sessionId || view.activeId === sessionId
    // Ein gescheitertes Terminal hat keinen Prozess mehr. Es entsteht neu.
    if (failed.has(sessionId)) {
      remove(sessionId)
      await nextTick()
    }
    add(sessionId)
    if (besideReading) replaceBeside({ kind: 'session', id: sessionId, reading: false })
    if (wanted) activate(sessionId, true)
  }

  /** Nimmt der Session das Terminal. War sie im Vollbild, kommt die Leseansicht. */
  function showStopped(sessionId: string): void {
    if (view.activeId === sessionId) read(sessionId, true)
    else if (view.besideTerminalId === sessionId) replaceBeside({ kind: 'session', id: sessionId, reading: true })
    remove(sessionId)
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

  function fail(sessionId: string): void {
    failed.add(sessionId)
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  function follow(): void {
    if (following) return
    following = true
    // Ein anderes Fenster hat hierher geführt. Die Session soll zu sehen sein.
    api.terminal.onShow((sessionId) => {
      dialogs.closeSearch()
      show(sessionId)
    })
    api.terminal.onExit(({ sessionId, exitCode, stopping }) => {
      if (stopping) showStopped(sessionId)
      // Ohne Fehler: getrennt mit Ctrl+Z oder die Session ist beendet. War sie
      // im Vollbild, sagt ein Hinweis im Raster, warum die Ansicht wechselte.
      else if (exitCode === 0) {
        const shown = view.activeId === sessionId || view.besideTerminalId === sessionId
        remove(sessionId)
        if (shown) notices.showNotice(m().environment.terminal.endedHere(titleOf(known(sessionId))))
      } else if (reconnects(exitCode, reconnectedAt.get(sessionId), Date.now())) {
        // Der Prozess der Terminals war weg: von selbst neu anhängen (T9), höchstens einmal je Minute.
        reconnectedAt.set(sessionId, Date.now())
        if (!reconnectNoticeShown) {
          reconnectNoticeShown = true
          notices.showNotice(m().environment.terminal.reconnected)
        }
        retryAttach(sessionId)
      } else fail(sessionId)
    })
  }

  return {
    openIds,
    known,
    showFile: guards.guarded(showFile),
    showFileBeside,
    closeDeletedFiles,
    /** „Daneben öffnen“ im Session-Baum (sessions/42) und im Popup mit dem Raster. */
    openSessionAtEdge,
    read,
    activate,
    leave: back,
    add,
    closePane: guards.guarded(closePane),
    openSession: guards.guarded(openSession),
    switchSession: guards.guardedAsync(switchSession),
    showStopped,
    resume,
    resuming,
    resumeFailures,
    newSession,
    typeAhead,
    builds,
    attempts,
    buildStarted,
    buildProgress,
    takeTyped,
    typeEarly,
    buildEnded,
    retryAttach,
    open: guards.guardedAsync(open),
    back: guards.guarded(backToGrid),
    fail,
    follow,
    syncWithSessions,
    leaveToOtherWindow,
    show,
    turnKey,
    waitsForTurn,
    attachTurn,
    attachDone,
    setTileOrder,
    setTileVisible
  }
})
