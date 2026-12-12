import { defineStore } from 'pinia'
import { nextTick, shallowReactive, shallowRef, watch } from 'vue'
import { attachLimitFor, attachTurns, turnKey } from '../sessions/attach-queue'
import type { NewSessionRequest } from '../../../shared/new-session'
import { runsInBackground, type Session } from '../../../shared/session'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import type { Failure } from '../../../shared/failure'
import { m } from '../composables/use-i18n'
import { latest } from '../util/latest'
import { readingOf, type NavigationStep } from '../frame/main-view'
import { resolveWith } from '../frame/layout-memory'
import { readableFailure } from '../errors/readable-error'
import { reconnects } from '../sessions/reconnect'
import { canOpen } from '../sessions/session-facts'
import { titleOf } from '../sessions/status'
import type { SessionLink } from '../sessions/dialog-preset'
import { useDialogsStore } from './dialogs'
import { useNoticesStore } from './notices'
import { useShellsStore } from './shells'
import { useStartupStore } from './startup'
import { useViewStore, type DropTarget } from './view'
import type { PaneId } from '../../../shared/pane'
import type { Content, Pane } from '../frame/layout'
import * as steps from '../sessions/start-steps'
import { exitCodeOfPty } from '../../../shared/terminal'
import type { SessionId } from '../../../shared/brands'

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
  /** Aus einem Ticket oder Feature gestartet: Erst nach dem Start wird die Session verknüpft. */
  ticket?: SessionLink | undefined
  /** Ziel außerhalb des Hauptbereichs nach der Bestätigung im Terminal. */
  onStarted?: ((id: SessionId) => void) | undefined
  /** Die Befehle der Vorbereitung, nach denen der Start fragt (Q34); „Ausführen“ lässt genau sie zu. */
  setup?: string[] | undefined
  /** Der halb angelegte Worktree (worktree-management/17): „Entfernen“ und „Erneut anlegen“ entfernen ihn. */
  incomplete?: string | undefined
  /** Solange der Auftrag erst entsteht (worktree-management/21): „Erneut versuchen“ beginnt damit von vorn. */
  again?: (() => Promise<void>) | undefined
  /** Der bestätigte Platz im Workspace, auch während Vorbereitung und Wiederholung. */
  placement?: SessionPlacement | undefined
}

export interface SessionPlacement {
  pane: PaneId
  owner: number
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
  const openIds = shallowRef<SessionId[]>([])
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
  const builds = shallowReactive(new Map<SessionId, steps.Build>())
  /** Nach der ID: wie oft das Terminal neu verbunden wurde. Ein neuer Wert baut es neu. */
  const attempts = shallowReactive(new Map<SessionId, number>())
  /** Nach der alten ID: die neue, zu der das Terminal zog (`followRenamed`). */
  const movedTo = new Map<SessionId, SessionId>()
  /** Wann ein Terminal zuletzt von selbst neu verbunden hat. */
  const reconnectedAt = new Map<SessionId, number>()
  let reconnectNoticeShown = false

  /** Die Sessions des Rasters in ihrer Reihenfolge, wie die Ansicht sie zeigt. */
  const tileOrder = shallowRef<SessionId[]>([])
  /** Kacheln, die gerade im sichtbaren Teil des Rasters liegen. */
  const visibleTiles = shallowReactive(new Set<SessionId>())
  /** Terminals, die noch warten, bis sie anhängen dürfen (`attach-queue.ts`), nach `turnKey`. */
  const waitingTurns = shallowReactive(new Set<string>())
  const turns = attachTurns(
    attachLimitFor(api.host),
    () => ({ fields: view.terminalIds, tileOrder: tileOrder.value, visibleTiles }),
    waitingTurns
  )
  watch([() => view.terminalIds, tileOrder, () => [...visibleTiles]], () => turns.update())

  /** Wartet die Session mit ihrem Terminal noch aufs Anhängen? */
  const waitsForTurn = (sessionId: SessionId): boolean => turns.waitsForTurn(sessionId, attempts.get(sessionId) ?? 0)
  function setTileOrder(sessionIds: SessionId[]): void {
    tileOrder.value = sessionIds
  }
  function setTileVisible(sessionId: SessionId, visible: boolean): void {
    if (visible) visibleTiles.add(sessionId)
    else visibleTiles.delete(sessionId)
  }
  /**
   * Terminals ohne Prozess. Sie zeigen ihre Meldung, bis man ihr Vollbild
   * verlässt oder die Session nicht mehr hier läuft.
   */
  const failed = new Set<SessionId>()
  /** Sessions, die gerade fortgesetzt werden. */
  const resuming = shallowReactive(new Set<SessionId>())
  /** Nach der ID der Session, warum das Fortsetzen scheiterte, mit der Art (technik/164). */
  const resumeFailures = shallowReactive(new Map<SessionId, Failure>())
  /** Die Sessions, wie `syncWithSessions` sie zuletzt bekommen hat. */
  let lastSessions: Session[] = []
  const nextSwitch = latest()

  /** Die Session, wie `syncWithSessions` sie zuletzt bekommen hat. */
  function known(sessionId: SessionId): Session | undefined {
    return lastSessions.find(({ id }) => id === sessionId)
  }

  /** Das Terminal der Session steht in einem Feld. */
  const shownInPane = (sessionId: SessionId): boolean => view.paneOfTerminal(sessionId) !== undefined

  function remove(sessionId: SessionId): void {
    failed.delete(sessionId)
    openIds.value = openIds.value.filter((id) => id !== sessionId)
    // Endet die Session in einem Feld, geht ihr Platz an den Nachbarn; im Vollbild geht das Vollbild.
    const pane = view.paneOfTerminal(sessionId)
    if (pane === undefined || view.keepMissing([pane])) return
    void view.navigate(view.isSplit ? { type: 'close', pane } : { type: 'leave' }, { ask: false })
  }

  /** Eine Session, die ein Feld verlassen hat, verwirft ihre Fehlermeldung. */
  function dropFailed(sessionId: SessionId | undefined): void {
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
   * (`leave` in `main-view.ts`). Die anderen Felder schließen.
   */
  function showInActive(content: Content | undefined): void {
    // Wer die Fehlermeldung verlässt, verwirft sie.
    if (newSession.value?.failure !== undefined) newSession.value = undefined
    void view.navigate(content ? { type: 'show', content } : { type: 'leave' })
  }

  /**
   * Was in keinem Feld steht, bekommt ein neues neben dem aktiven, ein leeres
   * aktives Feld zeigt es (terminal/35). Nichts verlässt dabei ein Feld, also
   * fragt nichts; nur ein Feld, das dieselbe Session jetzt anders zeigt, lässt
   * seine Meldung los.
   */
  function showBeside(content: Content): void {
    if (newSession.value?.failure !== undefined) newSession.value = undefined
    void view.open(content)
  }

  /** Das Terminal der Session im Vollbild, als einziges Feld. */
  function activate(sessionId: SessionId): void {
    showInActive({ kind: 'session', id: sessionId, reading: false })
  }

  function back(): void {
    showInActive(undefined)
  }

  /** Das Feld zeigt `content`; was es vorher zeigte, verwirft seine Meldung (`onNavigated`). Ein Weg von selbst: Er fragt nicht. */
  function replaceIn(pane: PaneId, content: Content, then: NavigationStep[] = []): void {
    void view.navigate([{ type: 'replace', pane, content }, ...then], { ask: false })
  }

  function add(sessionId: SessionId): void {
    if (!openIds.value.includes(sessionId)) openIds.value = [...openIds.value, sessionId]
  }
  /**
   * Eintritt und Austritt (technik/178): Zeigt ein Feld ein Terminal, gibt es das
   * Terminal, auch wenn Zurück oder Vor die Ansicht setzten; was die Anordnung
   * verlassen hat, verwirft seine Meldung; wer den Start der neuen Session
   * verlässt, auch deren Fehler.
   */
  view.onNavigated(({ before, after, left }) => {
    for (const id of view.terminalIds) add(id)
    if (before.kind === 'starting' && after.kind !== 'starting' && newSession.value?.failure !== undefined)
      newSession.value = undefined
    left.forEach(forgetLeft)
  })

  /** Das Feld mit der Session in der Anordnung des Fensters, gezeigt oder behalten. */
  function paneIn(sessionId: SessionId): Pane | undefined {
    return view.arrangementPanes.find(({ content }) => content?.kind === 'session' && content.id === sessionId)
  }

  /** Das Feld wird aktiv; aus dem Raster kommt seine behaltene Anordnung zurück (app-rahmen/43). */
  function activateIn(pane: PaneId): void {
    void view.navigate([{ type: 'unpark' }, { type: 'activate', pane }])
  }

  function show(sessionId: SessionId): void {
    // Jede Session ist höchstens einmal offen: Ist sie schon in einem Feld, wird dieses aktiv, auch in der behaltenen Anordnung (app-rahmen/43).
    const pane = paneIn(sessionId)
    if (pane !== undefined) {
      add(sessionId)
      const asTerminal: NavigationStep[] =
        pane.content?.kind === 'session' && pane.content.reading
          ? [{ type: 'replace', pane: pane.id, content: { kind: 'session', id: sessionId, reading: false } }]
          : []
      void view.navigate([{ type: 'unpark' }, ...asTerminal, { type: 'activate', pane: pane.id }])
      return
    }
    // Sonst bekommt sie ein neues Feld; das aktive bleibt (terminal/35).
    if (!view.arrangement?.fixed) add(sessionId)
    showBeside({ kind: 'session', id: sessionId, reading: false })
  }

  /**
   * Was im Hintergrund läuft, bekommt hier ein Terminal, ohne ins Vollbild zu
   * wechseln. Archivierte haben keine Kachel und werden nicht angehängt.
   */
  function syncWithSessions(sessions: Session[]): void {
    followRenamed(sessions)
    // Die behaltene Anordnung folgt neuen IDs und verliert Archiviertes; was die Liste noch nicht kennt, bleibt, die Shells des Fensters auch.
    const durable = view.parked?.fixed || view.parked?.durable
    view.refreshParked(
      resolveWith(sessions, (session) => isReadOnly(session) || (!!durable && !openIds.value.includes(session.id)), {
        keepUnknown: true,
        shells: useShellsStore().ids
      })
    )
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

  function moveTerminal(old: SessionId, next: SessionId): void {
    const ids = openIds.value
    movedTo.set(old, next)
    openIds.value = ids.includes(next) ? ids.filter((id) => id !== old) : ids.map((id) => (id === old ? next : id))
    failed.delete(old)
    void view.navigate({ type: 'follow', from: old, to: next }, { ask: false })
  }

  /**
   * Hält die Leseansicht eines Feldes bei ihrer Session. Läuft diese jetzt im
   * Hintergrund, etwa nach `/bg`, kommt ihr Terminal ins Feld. `/bg` gibt
   * ihr dabei eine neue ID.
   */
  function followReading(pane: PaneId, reading: SessionId, sessions: Session[], previous: Session[]): void {
    const renamed = sessions.find(({ replaces }) => replaces?.includes(reading))
    const session = renamed ?? sessions.find(({ id }) => id === reading)
    if (!session) return leaveGone(pane, reading, sessions, previous)
    if (session.archived && view.keepMissing([pane])) return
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
  function leaveGone(pane: PaneId, sessionId: SessionId, sessions: Session[], previous: Session[]): void {
    const gone = previous.find(({ id }) => id === sessionId)
    // Ohne Eintrag davor ist sie nur noch nicht angekommen.
    if (!gone) return
    const earlier = sessions.find(({ id }) => gone.replaces?.includes(id))
    if (earlier) replaceIn(pane, { kind: 'session', id: earlier.id, reading: true })
    else if (!view.keepMissing([pane])) {
      if (view.isSplit) void view.navigate({ type: 'close', pane }, { ask: false })
      else back()
    }
  }

  /** Zeigt die Session in dem anderen Fenster, in dem sie läuft; `false`, wenn keines sie hat (Antwort unverändert). */
  const showElsewhere = (sessionId: SessionId): Promise<boolean> => api.terminal.showElsewhere(sessionId)

  /** Ein anderes Fenster hat die Session zuerst geöffnet. */
  async function leaveToOtherWindow(sessionId: SessionId): Promise<void> {
    const wanted = shownInPane(sessionId)
    remove(sessionId)
    if (wanted) await showElsewhere(sessionId)
  }

  /** Jede Session ist in der App höchstens einmal offen. */
  async function open(sessionId: SessionId, stillWanted = (): boolean => true): Promise<void> {
    if (!openIds.value.includes(sessionId) && (await showElsewhere(sessionId))) return
    if (stillWanted()) show(sessionId)
  }

  /**
   * Zurück ins Raster (app-rahmen/43): Die Anordnung bleibt mit allem darin
   * erhalten und fragt darum nichts, auch keine Canvas. Ohne Anordnung, etwa
   * beim Start einer neuen Session, geht das Vollbild.
   */
  async function backToGrid(): Promise<void> {
    await view.park()
  }

  /** Die Session, wenn sie in ein Feld kann: bekannt, mit Ort oder schon angehängt. */
  function openable(sessionId: SessionId): Session | undefined {
    const session = known(sessionId)
    return session && (canOpen(session) || openIds.value.includes(sessionId)) ? session : undefined
  }

  /** Wie die Session in einem Feld steht: als Leseansicht oder als Terminal, wie beim Klick auf die Kachel. */
  function sessionContent(session: Session): Extract<Content, { kind: 'session' }> {
    return { kind: 'session', id: session.id, reading: isReadOnly(session) }
  }

  /** Die Seitenleiste hängt ein Terminal selbst an; im Workspace folgt es der bestätigten Navigation. */
  function contentFor(session: Session): Extract<Content, { kind: 'session' }> {
    const content = sessionContent(session)
    if (!content.reading) add(content.id)
    return content
  }

  /**
   * Eine Session im neuen Feld an einer Randzone oder am äußeren Rand. Steht
   * sie schon in einem Feld, wird nur dieses aktiv (bis app-rahmen/40 sie verschiebt).
   */
  function openSessionAt(target: DropTarget, sessionId: SessionId): void {
    const session = openable(sessionId)
    if (!session || !view.layout) return
    if (view.arrangement?.fixed) {
      void view.placeFixed({ content: sessionContent(session), label: titleOf(session), target })
      return
    }
    const existing = view.paneOfSession(sessionId)
    if (existing !== undefined) return view.activate(existing)
    view.splitAt(target, sessionContent(session))
  }

  /** Eine neu gestartete Session kommt in das Feld, das beim Start für sie leer blieb, und bekommt die Tastatur. */
  function replaceWithSession(pane: PaneId, sessionId: SessionId): void {
    add(sessionId)
    replaceIn(pane, { kind: 'session', id: sessionId, reading: false }, [{ type: 'activate', pane }])
  }

  /** „Session wählen“ im leeren Feld: Die Session kommt in dieses Feld. */
  function openSessionInto(pane: PaneId, sessionId: SessionId): void {
    const session = openable(sessionId)
    if (session) void view.fillPane(pane, sessionContent(session))
  }

  /** „Daneben öffnen“ im Session-Baum: rechts neben dem aktiven Feld. */
  function openSessionBeside(sessionId: SessionId): void {
    const pane = view.activePane
    if (pane !== undefined) openSessionAt({ pane, edge: 'right' }, sessionId)
  }

  /**
   * ✕ eines Feldes: Sein Platz geht an den Nachbarn. Ein einzelnes Shell-Feld
   * führt zurück zur vorherigen Ansicht. Eine Datei oder Canvas mit
   * Änderungen fragt vorher (`navigate`). Das Versprechen erfüllt sich, wenn das
   * Feld zu ist oder man „Abbrechen“ wählte: Wer danach den Fokus setzt, wartet darauf.
   */
  async function closePane(pane: PaneId | undefined): Promise<void> {
    if (pane !== undefined) await view.navigate({ type: 'close-pane', pane })
  }

  /**
   * Öffnet die Session je nach Ort als Leseansicht oder als Terminal: in ihrem
   * Feld oder in einem neuen (terminal/35). Nichts verlässt ein Feld, also fragt
   * keine Canvas.
   */
  function openSession(session: Session): Promise<void> {
    // Aus dem Raster kommt die behaltene Anordnung zurück (app-rahmen/43): Steht die Session darin, wird ihr Feld aktiv.
    const pane = paneIn(session.id)
    // Zeigt das Feld sie anders, als sie sich jetzt öffnet (Leseansicht statt Terminal), wechselt es.
    const asTerminal = pane?.content?.kind === 'session' && !pane.content.reading
    if (pane !== undefined && asTerminal !== isReadOnly(session)) activateIn(pane.id)
    else if (!isReadOnly(session)) void open(session.id)
    else showBeside({ kind: 'session', id: session.id, reading: true })
    return Promise.resolve()
  }

  /** Der Wechsel in der Leiste behält die anderen Felder und die Teiler. */
  async function switchSession(session: Session): Promise<void> {
    const isLatest = nextSwitch()
    const pane = paneIn(session.id)
    if (pane !== undefined) return activateIn(pane.id)
    const before = view.view
    if (!isReadOnly(session)) {
      return open(session.id, () => isLatest() && view.view === before)
    }
    showBeside({ kind: 'session', id: session.id, reading: true })
  }

  /**
   * Setzt eine beendete Session fort und zeigt sie im Vollbild. Scheitert das,
   * zeigt die Leseansicht die Meldung. Wer inzwischen woanders ist, bleibt dort.
   */
  async function resume(sessionId: SessionId): Promise<void> {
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
    if (pane !== undefined) replaceIn(pane, { kind: 'session', id: sessionId, reading: false })
  }

  /** Das Feld zeigt die Session als Leseansicht statt als Terminal. */
  function readIn(pane: PaneId | undefined, sessionId: SessionId): void {
    if (pane !== undefined) replaceIn(pane, { kind: 'session', id: sessionId, reading: true })
  }

  /** Nimmt der Session das Terminal. War sie im Vollbild, kommt die Leseansicht. */
  function showStopped(sessionId: SessionId): void {
    readIn(view.paneOfTerminal(sessionId), sessionId)
    remove(sessionId)
  }

  const typeAheadKeys = steps.typeAheadKeysFor(api.host)

  /** Ändert das vorab Getippte: ohne `sessionId` das der neuen Session ohne ID. */
  function changeTyped(sessionId: SessionId | undefined, change: (typed: string) => string): void {
    if (sessionId === undefined) changeNewTyped(change)
    else changeBuildTyped(sessionId, change)
  }

  function changeNewTyped(change: (typed: string) => string): void {
    const state = newSession.value
    if (!state || state.failure) return
    const typed = change(state.build.typed)
    if (typed !== state.build.typed) newSession.value = { ...state, build: { ...state.build, typed } }
  }

  function changeBuildTyped(sessionId: SessionId, change: (typed: string) => string): void {
    const build = builds.get(sessionId)
    if (!build || build.failure !== undefined) return
    const typed = change(build.typed)
    if (typed !== build.typed) builds.set(sessionId, { ...build, typed })
  }

  /**
   * Eine Taste auf den Schritten vor dem ersten Bild: ohne `sessionId` für die
   * neue Session ohne ID. Strg+V (macOS: Cmd+V) fügt die Zwischenablage ein.
   */
  function typeAhead(key: KeyboardEvent, sessionId?: SessionId): void {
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
  function typeEarly(sessionId: SessionId, data: string, shown: boolean): string | undefined {
    const build = builds.get(sessionId)
    if (!build) return data
    const { typed, send } = steps.routeInput(shown, build.typed, data)
    if (typed !== build.typed) builds.set(sessionId, { ...build, typed })
    return send
  }

  /** Das Terminal beginnt: ohne Aufbau vom Start sind es nur seine beiden Schritte. */
  function buildStarted(sessionId: SessionId): void {
    if (!builds.has(sessionId)) builds.set(sessionId, steps.attachBuild(performance.now()))
  }

  /**
   * Das Terminal meldet seinen Schritt: erste Ausgabe, Wecken, das Bild steht,
   * gescheitert. Nur das Terminal des laufenden Versuchs: Das eines älteren
   * endet womöglich erst nach `retryAttach` und träfe sonst den neuen Aufbau.
   */
  function buildProgress(
    sessionId: SessionId,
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
  function takeTyped(sessionId: SessionId): string {
    const build = builds.get(sessionId)
    if (!build?.typed) return ''
    builds.set(sessionId, { ...build, typed: '' })
    return build.typed
  }

  /** Das Terminal ist weg: Sein Aufbau gilt nicht mehr. */
  function buildEnded(sessionId: SessionId, attempt: number): void {
    // Das Terminal eines älteren Versuchs geht erst, wenn der neue schon da ist (T2).
    if ((attempts.get(sessionId) ?? 0) === attempt) builds.delete(sessionId)
  }

  /** „Erneut versuchen“ am Terminal: Es entsteht neu und verbindet sich noch einmal. */
  function retryAttach(sessionId: SessionId): void {
    failed.delete(sessionId)
    builds.set(sessionId, steps.attachBuild(performance.now()))
    attempts.set(sessionId, (attempts.get(sessionId) ?? 0) + 1)
  }

  /**
   * Das Terminal der Session ist abgebaut: Sein `claude attach` endet, die Session
   * läuft weiter. Zog es zu einer neuen ID (nach `/clear`), nennt die Meldung diese;
   * deren Anhängen wartet auf das Ende (terminal/28).
   */
  function detach(sessionId: SessionId): void {
    const next = movedTo.get(sessionId)
    movedTo.delete(sessionId)
    api.terminal.detach({ sessionId, ...(next !== undefined && { movedTo: next }) })
  }

  function fail(sessionId: SessionId): void {
    failed.add(sessionId)
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  const follow = followOnce(() => [
    // Ein anderes Fenster hat hierher geführt. Die Session soll zu sehen sein.
    api.terminal.onShow((sessionId) => {
      dialogs.close('search')
      show(sessionId)
    }),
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
  ])

  return {
    openIds,
    known,
    /** Randzonen, äußerer Rand und das Popup mit dem Raster. */
    openSessionAt,
    contentFor,
    openSessionInto,
    replaceWithSession,
    /** „Daneben öffnen“ im Session-Baum (sessions/42). */
    openSessionBeside,
    activate,
    leave: back,
    add,
    closePane,
    openSession,
    switchSession,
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
    open,
    back: backToGrid,
    fail,
    follow,
    syncWithSessions,
    leaveToOtherWindow,
    showElsewhere,
    show,
    turnKey,
    waitsForTurn,
    attachTurn: turns.attachTurn,
    attachDone: turns.attachDone,
    setTileOrder,
    setTileVisible
  }
})
