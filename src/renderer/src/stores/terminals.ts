import { defineStore } from 'pinia'
import { nextTick, shallowReactive, shallowRef, watch } from 'vue'
import { attachLimitFor, attachQueue, type AttachRank } from '../sessions/attach-queue'
import type { NewSessionRequest } from '../../../shared/new-session'
import { runsInBackground, type Session } from '../../../shared/session'
import { api } from '../app/api'
import type { Failure } from '../../../shared/failure'
import { m } from '../composables/use-i18n'
import { latest } from '../shell/latest'
import { readingOf } from '../shell/main-view'
import { resolveWith } from '../shell/layout-memory'
import { readableFailure } from '../shell/readable-error'
import { reconnects } from '../sessions/reconnect'
import { canOpen } from '../sessions/session-facts'
import { titleOf } from '../sessions/status'
import type { TicketLink } from '../shell/dialog-preset'
import { useDialogsStore } from './dialogs'
import { useNoticesStore } from './notices'
import { useLeaveGuardsStore } from './leave-guards'
import { useStartupStore } from './startup'
import { useViewStore } from './view'
import type { PaneId } from '../../../shared/pane'
import type { Content, Edge } from '../shell/layout'
import type { DropTarget } from './view'
import * as steps from '../start/start-steps'
import { exitCodeOfPty } from '../../../shared/terminal'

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
  /** Die Befehle der Vorbereitung, nach denen der Start fragt (Q34); „Ausführen“ lässt genau sie zu. */
  setup?: string[] | undefined
}

/**
 * Die Terminals dieses Fensters: welche Sessions eines haben, in welcher
 * Reihenfolge sie anhängen und ihr Aufbau, auch der der neuen Session. Was der
 * Hauptbereich zeigt, hält `stores/view.ts` (technik/136); die Wege dorthin,
 * die ein Terminal betreffen, gehen hier durch.
 */
export const useTerminalsStore = defineStore('terminals', () => {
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
  /** Nach der alten ID: die neue, zu der das Terminal zog (`followRenamed`). */
  const movedTo = new Map<string, string>()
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
    if (view.terminalIds.includes(sessionId)) return [0]
    const index = tileOrder.value.indexOf(sessionId)
    const place = index < 0 ? tileOrder.value.length : index
    return visibleTiles.has(sessionId) ? [1, place] : [2, place]
  }
  const attachTurns = attachQueue(attachLimitFor(api.host), attachRank, (key, waiting) => {
    if (waiting) waitingTurns.add(key)
    else waitingTurns.delete(key)
  })
  watch([() => view.terminalIds, tileOrder, () => [...visibleTiles]], () => attachTurns.update())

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
  /** Nach der ID der Session, warum das Fortsetzen scheiterte, mit der Art (technik/164). */
  const resumeFailures = shallowReactive(new Map<string, Failure>())
  /** Die Sessions, wie `syncWithSessions` sie zuletzt bekommen hat. */
  let lastSessions: Session[] = []
  let following = false
  const nextSwitch = latest()

  /** Die Session, wie `syncWithSessions` sie zuletzt bekommen hat. */
  function known(sessionId: string): Session | undefined {
    return lastSessions.find(({ id }) => id === sessionId)
  }

  /** Das Terminal der Session steht in einem Feld. */
  const shownInPane = (sessionId: string): boolean => view.paneOfTerminal(sessionId) !== undefined

  function remove(sessionId: string): void {
    failed.delete(sessionId)
    openIds.value = openIds.value.filter((id) => id !== sessionId)
    // Endet die Session in einem Feld, geht ihr Platz an den Nachbarn; im Vollbild geht das Vollbild.
    const pane = view.paneOfTerminal(sessionId)
    if (pane === undefined) return
    view.dispatch(view.isSplit ? { type: 'close', pane } : { type: 'leave' })
  }

  /** Eine Session, die ein Feld verlassen hat, verwirft ihre Fehlermeldung. */
  function dropFailed(sessionId: string | undefined): void {
    if (sessionId && failed.has(sessionId) && !shownInPane(sessionId)) remove(sessionId)
  }

  /**
   * Was ein Feld verlassen hat, verwirft seine Meldung: die Leseansicht die
   * des Fortsetzens, ein gescheitertes Terminal sich selbst.
   */
  function forgetLeft(left: Content | undefined): void {
    if (left?.kind !== 'session') return
    if (left.reading) {
      if (view.paneOfSession(left.id) === undefined) resumeFailures.delete(left.id)
    } else dropFailed(left.id)
  }

  /**
   * Das aktive Feld zeigt `content`, oder mit `undefined` geht das Vollbild
   * (`leave` in `main-view.ts`). Ohne `keepSplit` schließen die anderen Felder.
   */
  function showInActive(content: Content | undefined, keepSplit = false): void {
    const left = keepSplit ? [view.active?.content] : view.panes.map((pane) => pane.content)
    // Wer die Fehlermeldung verlässt, verwirft sie.
    if (newSession.value?.failure !== undefined) newSession.value = undefined
    view.dispatch(content ? { type: 'show', content, keepSplit } : { type: 'leave' })
    left.forEach(forgetLeft)
  }

  /** Das Terminal der Session im aktiven Feld; ohne `keepSplit` als einziges Feld. */
  function activate(sessionId: string, keepSplit = false): void {
    showInActive({ kind: 'session', id: sessionId, reading: false }, keepSplit)
  }

  /** Zeigt den Verlauf der Session zum Lesen, ohne ein Terminal anzuhängen. */
  function read(sessionId: string, keepSplit = false): void {
    showInActive({ kind: 'session', id: sessionId, reading: true }, keepSplit)
  }

  function back(): void {
    showInActive(undefined)
  }

  /** Das Feld zeigt `content`; was es vorher zeigte, verwirft seine Meldung. */
  function replaceIn(pane: PaneId, content: Content): void {
    const left = view.contentOf(pane)
    view.dispatch({ type: 'replace', pane, content })
    forgetLeft(left)
  }

  function add(sessionId: string): void {
    if (!openIds.value.includes(sessionId)) openIds.value = [...openIds.value, sessionId]
  }
  // Zeigt ein Feld ein Terminal, gibt es das Terminal, auch wenn Zurück oder Vor die Ansicht setzten.
  watch(
    () => view.terminalIds,
    (ids) => {
      for (const id of ids) add(id)
    },
    { flush: 'sync' }
  )

  /** Das aktive Feld, als Bereich für die Rückfrage. */
  const activeScope = (): PaneId[] => (view.activePane === undefined ? [] : [view.activePane])

  function show(sessionId: string): void {
    // Aus dem Raster kommt die behaltene Anordnung zurück (app-rahmen/43); dann gilt dasselbe wie in ihr.
    view.unpark()
    // Jede Session ist höchstens einmal offen: Ist sie schon in einem Feld, wird dieses aktiv.
    const pane = view.paneOfSession(sessionId)
    if (pane !== undefined) {
      add(sessionId)
      if (view.paneOfTerminal(sessionId) === undefined)
        replaceIn(pane, { kind: 'session', id: sessionId, reading: false })
      return view.activate(pane)
    }
    // Nur das aktive Feld wechselt.
    leaving(activeScope(), () => {
      add(sessionId)
      activate(sessionId, true)
    })
  }

  /**
   * Was im Hintergrund läuft, bekommt hier ein Terminal, ohne ins Vollbild zu
   * wechseln. Archivierte haben keine Kachel und werden nicht angehängt.
   */
  function syncWithSessions(sessions: Session[]): void {
    followRenamed(sessions)
    // Die behaltene Anordnung folgt neuen IDs und verliert Archiviertes; was die Liste noch nicht kennt, bleibt.
    view.refreshParked(resolveWith(sessions, isReadOnly, { keepUnknown: true }))
    for (const { id, archived, location } of sessions) {
      if (location === 'background' && !archived) add(id)
      // Läuft sie nirgends oder in einem fremden Terminal, zählt der Fehler
      // nicht mehr. Wechselt sie wieder in den Hintergrund, hängt sich die App
      // neu an.
      const gone = location === 'nowhere' || location === 'terminal'
      if (gone && failed.has(id) && !shownInPane(id)) remove(id)
    }
    followReadings(sessions)
    lastSessions = sessions
  }

  /** Lesende Felder folgen ihrer Session auf die neue ID, etwa nach `/clear`. */
  function followReadings(sessions: Session[]): void {
    for (const pane of view.panes) {
      const reading = readingOf(pane.content)
      if (reading) followReading(pane.id, reading, sessions, lastSessions)
    }
  }

  /**
   * Hält offene Terminals bei ihrer Session, wenn diese eine neue ID bekommt,
   * etwa nach `/clear`. Kachel und Feld gehen an die neue ID über.
   * Claude Code beendet das alte `attach` nicht (terminal/28): Das alte Terminal
   * meldet beim Abbau die neue ID, und deren `attach` wartet auf sein Ende.
   */
  function followRenamed(sessions: Session[]): void {
    for (const old of openIds.value) {
      const renamed = sessions.find(({ id, replaces }) => id !== old && replaces?.includes(old))
      if (renamed) moveTerminal(old, renamed.id)
    }
  }

  function moveTerminal(old: string, next: string): void {
    const ids = openIds.value
    movedTo.set(old, next)
    openIds.value = ids.includes(next) ? ids.filter((id) => id !== old) : ids.map((id) => (id === old ? next : id))
    failed.delete(old)
    view.dispatch({ type: 'follow', from: old, to: next })
  }

  /**
   * Hält die Leseansicht eines Feldes bei ihrer Session. Läuft diese jetzt im
   * Hintergrund, etwa nach `/bg`, kommt ihr Terminal ins Feld. `/bg` gibt
   * ihr dabei eine neue ID.
   */
  function followReading(pane: PaneId, reading: string, sessions: Session[], previous: Session[]): void {
    const renamed = sessions.find(({ replaces }) => replaces?.includes(reading))
    const session = renamed ?? sessions.find(({ id }) => id === reading)
    if (!session) return leaveGone(pane, reading, sessions, previous)
    // Beim Fortsetzen entscheidet `resume`. Seine Meldung bleibt stehen.
    if (!renamed && (resuming.has(reading) || resumeFailures.has(reading))) return
    moveReading(pane, session, !!renamed)
  }

  /**
   * Die Leseansicht des Feldes zeigt jetzt `session`: als Terminal, wenn sie
   * läuft, sonst unter ihrer neuen ID. *App* heißt hier: Sie war angehängt,
   * bevor ihre alte ID wegfiel, oder ein anderes Fenster war schneller. Dann
   * führt `show` dorthin.
   */
  function moveReading(pane: PaneId, session: Session, renamed: boolean): void {
    const running = runsInBackground(session.location)
    if (!running && !renamed) return
    if (running) add(session.id)
    replaceIn(pane, { kind: 'session', id: session.id, reading: !running })
  }

  /**
   * Die Session der Leseansicht ist aus der Liste verschwunden: Endet eine
   * übernommene ohne neuen Turn, gilt wieder ihre frühere ID. Eine Session ganz
   * ohne Nachricht hinterlässt nichts.
   */
  function leaveGone(pane: PaneId, sessionId: string, sessions: Session[], previous: Session[]): void {
    const gone = previous.find(({ id }) => id === sessionId)
    // Ohne Eintrag davor ist sie nur noch nicht angekommen.
    if (!gone) return
    const earlier = sessions.find(({ id }) => gone.replaces?.includes(id))
    if (earlier) replaceIn(pane, { kind: 'session', id: earlier.id, reading: true })
    else if (view.isSplit) closePane(pane)
    else back()
  }

  /** Ein anderes Fenster hat die Session zuerst geöffnet. */
  async function leaveToOtherWindow(sessionId: string): Promise<void> {
    const wanted = shownInPane(sessionId)
    remove(sessionId)
    if (wanted) await api.terminal.showElsewhere(sessionId)
  }

  /** Jede Session ist in der App höchstens einmal offen. */
  async function open(sessionId: string, stillWanted = (): boolean => true): Promise<void> {
    const here = openIds.value.includes(sessionId)
    if (!here && (await api.terminal.showElsewhere(sessionId))) return
    if (stillWanted()) show(sessionId)
  }

  /**
   * Zurück ins Raster (app-rahmen/43): Die Anordnung bleibt mit allem darin
   * erhalten und fragt darum nichts, auch keine Canvas. Ohne Anordnung, etwa
   * beim Start einer neuen Session, geht das Vollbild.
   */
  function backToGrid(): Promise<void> {
    if (view.layout) view.park()
    else back()
    return Promise.resolve()
  }

  /** Was bei Zurück und Vor seine Felder verlassen hat, verwirft seine Meldungen (app-rahmen/44). */
  function releaseLeft(left: readonly (Content | undefined)[]): void {
    left.forEach(forgetLeft)
  }

  /** Zeigt die Datei im Hauptbereich, statt Raster oder Session. */
  function showFile(path: string): void {
    // Steht sie schon in einem Feld, wird dieses aktiv; es ändert sich nichts, also fragt auch nichts.
    if (activateFileField(path)) return
    leaving(activeScope(), () => showFileNow(path))
  }

  /** Steht die Datei schon in einem Feld, wird es aktiv. `false`: Sie steht in keinem. */
  function activateFileField(path: string): boolean {
    const pane = view.paneOfFile(path)
    if (pane === undefined) return false
    view.activate(pane)
    return true
  }

  const replaceWithFile = guards.guarded(showFile)
  /**
   * Eine Datei in ihrem Feld oder im aktiven (Explorer, Cmd+P, Board): Das
   * bestehende Feld zu aktivieren, fragt nichts. Aus dem Raster kommt dabei die
   * behaltene Anordnung zurück (app-rahmen/43).
   */
  function showFileGuarded(path: string): Promise<void> {
    view.unpark()
    return activateFileField(path) ? Promise.resolve() : replaceWithFile(path)
  }

  /** Die Datei im aktiven Feld; die anderen bleiben. */
  function showFileNow(path: string): void {
    showInActive({ kind: 'file', path }, true)
  }

  /**
   * „Rechts daneben öffnen“ und „Darunter öffnen“: die Datei im neuen Feld neben
   * dem aktiven, ohne zu ziehen (U20). Zeigt der Hauptbereich nichts, öffnet sie
   * sich dort.
   */
  function showFileBeside(path: string, edge: Edge = 'right'): void {
    view.unpark()
    if (!view.layout) return showFile(path)
    view.dispatch({ type: 'split', edge, content: { kind: 'file', path } })
  }

  /** Loslassen einer Datei in einer Randzone: im neuen Feld an dieser Seite. */
  function showFileAt(target: DropTarget, path: string): void {
    splitFor(target, { kind: 'file', path })
  }

  /** Ein neues Feld mit `content` an der Randzone eines Feldes oder am äußeren Rand. */
  function splitFor(target: DropTarget, content: Content): void {
    if (target.pane === 'root') view.dispatch({ type: 'splitRoot', edge: target.edge, content })
    else view.dispatch({ type: 'split', pane: target.pane, edge: target.edge, content })
  }

  /**
   * Schließt die Felder mit gelöschten Dateien, ohne zu fragen: Die Rückfrage
   * zum Löschen hat Ungespeichertes schon genannt (dateien/24).
   */
  function closeDeletedFiles(gone: (path: string) => boolean): void {
    view.refreshParked((content) => (content.kind === 'file' && gone(content.path) ? undefined : content))
    for (const pane of view.panes) {
      const path = pane.content?.kind === 'file' ? pane.content.path : undefined
      if (path === undefined || !gone(path)) continue
      if (view.isSplit) closePaneNow(pane.id)
      else back()
    }
  }

  /** Die Session, wenn sie in ein Feld kann: bekannt, mit Ort oder schon angehängt. */
  function openable(sessionId: string): Session | undefined {
    const session = known(sessionId)
    return session && (canOpen(session) || openIds.value.includes(sessionId)) ? session : undefined
  }

  /** Wie die Session in einem Feld steht: als Leseansicht oder als Terminal, wie beim Klick auf die Kachel. */
  function contentFor(session: Session): Content {
    const reading = isReadOnly(session)
    if (!reading) add(session.id)
    return { kind: 'session', id: session.id, reading }
  }

  /**
   * Eine Session im neuen Feld an einer Randzone oder am äußeren Rand. Steht
   * sie schon in einem Feld, wird nur dieses aktiv (bis app-rahmen/40 sie verschiebt).
   */
  function openSessionAt(target: DropTarget, sessionId: string): void {
    const session = openable(sessionId)
    if (!session || !view.layout) return
    const existing = view.paneOfSession(sessionId)
    if (existing !== undefined) return view.activate(existing)
    splitFor(target, contentFor(session))
  }

  /** Eine neu gestartete Session ersetzt, was das Feld zeigte (app-rahmen/39), und bekommt die Tastatur. */
  function replaceWithSession(pane: PaneId, sessionId: string): void {
    add(sessionId)
    replaceIn(pane, { kind: 'session', id: sessionId, reading: false })
    view.activate(pane)
  }

  /** „Session wählen“ im leeren Feld: Die Session kommt in dieses Feld. */
  function openSessionInto(pane: PaneId, sessionId: string): void {
    const session = openable(sessionId)
    if (!session || view.contentOf(pane) !== undefined) return
    const existing = view.paneOfSession(sessionId)
    if (existing !== undefined) return view.activate(existing)
    view.dispatch({ type: 'replace', pane, content: contentFor(session) })
    view.activate(pane)
  }

  /** „Daneben öffnen“ im Session-Baum: rechts neben dem aktiven Feld. */
  function openSessionBeside(sessionId: string): void {
    const pane = view.activePane
    if (pane !== undefined) openSessionAt({ pane, edge: 'right' }, sessionId)
  }

  /** ✕ eines Feldes: Sein Platz geht an den Nachbarn. */
  function closePane(pane: PaneId | undefined): void {
    if (pane !== undefined) leaving([pane], () => closePaneNow(pane))
  }

  function closePaneNow(pane: PaneId): void {
    if (!view.isSplit) return
    const left = view.contentOf(pane)
    view.dispatch({ type: 'close', pane })
    forgetLeft(left)
  }

  /** Öffnet die Session je nach Ort als Leseansicht oder als Terminal. */
  function openSession(session: Session): void {
    // Wie das Terminal ersetzt auch die Leseansicht nur das aktive Feld; steht die Session schon in einem, wird dieses aktiv.
    if (!isReadOnly(session)) return void open(session.id)
    const stands = view.paneOfSession(session.id) !== undefined
    leaving(stands ? [] : activeScope(), () => read(session.id, true))
  }

  const guardedOpenSession = guards.guarded(openSession)
  /** Eine Session in ihrem Feld oder im aktiven: Das bestehende Feld zu aktivieren, fragt eine Canvas nicht. */
  function openSessionGuarded(session: Session): Promise<void> {
    // Aus dem Raster kommt die behaltene Anordnung zurück (app-rahmen/43): Steht die Session darin, wird ihr Feld aktiv.
    view.unpark()
    const pane = view.paneOfSession(session.id)
    // Zeigt das Feld sie anders, als sie sich jetzt öffnet (Leseansicht statt Terminal), wechselt es: der übliche Weg.
    const asTerminal = view.paneOfTerminal(session.id) !== undefined
    if (pane === undefined || asTerminal === isReadOnly(session)) return guardedOpenSession(session)
    view.activate(pane)
    return Promise.resolve()
  }

  /** Der Wechsel in der Leiste behält die anderen Felder und die Teiler. */
  async function switchSession(session: Session): Promise<void> {
    view.unpark()
    const isLatest = nextSwitch()
    const before = view.view
    const pane = view.paneOfSession(session.id)
    if (pane !== undefined) return view.activate(pane)
    if (!isReadOnly(session)) {
      return open(session.id, () => isLatest() && view.view === before)
    }
    leaving(activeScope(), () => read(session.id, true))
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
      .catch((error: unknown) => ({ outcome: 'failed' as const, failure: readableFailure(error) }))
    resuming.delete(sessionId)
    if (result.outcome === 'elsewhere') return
    if (result.outcome === 'failed') {
      // Das Terminal hat für die Meldung keinen Platz: Sein Feld zeigt die Leseansicht.
      readIn(view.paneOfTerminal(sessionId), sessionId)
      resumeFailures.set(sessionId, result.failure)
      return
    }
    // Ein gescheitertes Terminal hat keinen Prozess mehr. Es entsteht neu; sein Feld bleibt.
    if (failed.has(sessionId)) {
      readIn(view.paneOfTerminal(sessionId), sessionId)
      remove(sessionId)
      await nextTick()
    }
    add(sessionId)
    const pane = view.paneOfSession(sessionId)
    if (pane !== undefined)
      view.dispatch({ type: 'replace', pane, content: { kind: 'session', id: sessionId, reading: false } })
  }

  /** Das Feld zeigt die Session als Leseansicht statt als Terminal. */
  function readIn(pane: PaneId | undefined, sessionId: string): void {
    if (pane !== undefined)
      view.dispatch({ type: 'replace', pane, content: { kind: 'session', id: sessionId, reading: true } })
  }

  /** Nimmt der Session das Terminal. War sie im Vollbild, kommt die Leseansicht. */
  function showStopped(sessionId: string): void {
    readIn(view.paneOfTerminal(sessionId), sessionId)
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
    } else builds.set(sessionId, steps.fail(build, event.failure, now))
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

  /**
   * Das Terminal der Session ist abgebaut: Sein `claude attach` endet, die Session
   * läuft weiter. Zog es zu einer neuen ID (nach `/clear`), nennt die Meldung diese;
   * deren Anhängen wartet auf das Ende (terminal/28).
   */
  function detach(sessionId: string): void {
    const next = movedTo.get(sessionId)
    movedTo.delete(sessionId)
    api.terminal.detach({ sessionId, ...(next !== undefined && { movedTo: next }) })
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
    api.terminal.onExit(({ sessionId, exit, stopping }) => {
      if (stopping) showStopped(sessionId)
      // Ohne Fehler: getrennt mit Ctrl+Z oder die Session ist beendet. War sie
      // im Vollbild, sagt ein Hinweis im Raster, warum die Ansicht wechselte.
      else if (exitCodeOfPty(exit) === 0) {
        const shown = shownInPane(sessionId)
        remove(sessionId)
        if (shown) notices.showNotice(m().environment.terminal.endedHere(titleOf(known(sessionId))))
      } else if (reconnects(exit, reconnectedAt.get(sessionId), Date.now())) {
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
    showFile: showFileGuarded,
    showFileBeside,
    showFileAt,
    closeDeletedFiles,
    /** Randzonen, äußerer Rand und das Popup mit dem Raster. */
    openSessionAt,
    openSessionInto,
    replaceWithSession,
    /** „Daneben öffnen“ im Session-Baum (sessions/42). */
    openSessionBeside,
    read,
    activate,
    leave: back,
    add,
    closePane: guards.guarded(closePane),
    openSession: openSessionGuarded,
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
    detach,
    open: guards.guardedAsync(open),
    back: backToGrid,
    releaseLeft,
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
