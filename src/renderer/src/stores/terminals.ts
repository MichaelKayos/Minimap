import { defineStore } from 'pinia'
import { nextTick, shallowReactive, shallowRef } from 'vue'
import type { Session } from '../../../shared/session'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { useReadingFollow } from '../composables/use-reading-follow'
import { useTerminalBuilds } from '../composables/use-terminal-builds'
import type { Failure } from '../../../shared/failure'
import { m } from '../composables/use-i18n'
import { useSessionWindowFocus } from './session-window-focus'
import type { NavigationStep } from '../frame/main-view'
import { resolveWith } from '../frame/layout-memory'
import { readableFailure } from '../errors/readable-error'
import { titleOf } from '../sessions/status'
import type { NewSessionState } from '../sessions/new-session-state'
import { useAttachTurns } from './attach-turns'
import { useDialogsStore } from './dialogs'
import { useNoticesStore } from './notices'
import { useShellsStore } from './shells'
import { useStartupStore } from './startup'
import { useTerminalConnectionsStore } from './terminal-connections'
import { useViewStore } from './view'
import { useViewTabsStore } from './view-tabs'
import { useViewPanesStore } from './view-panes'
import { useViewOpenStore } from './view-open'
import type { PaneId } from '../../../shared/pane'
import type { Content, Pane } from '../frame/layout'
import type { SessionId } from '../../../shared/brands'

/** Sessions, die nicht in der App laufen, öffnen sich als Leseansicht. */
export function isReadOnly(session: Session): boolean {
  return session.kind === 'native' || session.location === 'terminal' || session.location === 'nowhere'
}

/** Wie die Session in einem Feld steht: als Leseansicht oder als Terminal, wie beim Klick auf die Kachel. */
export function sessionContent(session: Session): Extract<Content, { kind: 'session' }> {
  return { kind: 'session', id: session.id, reading: isReadOnly(session) }
}

export { stopOption } from '../sessions/session-actions'

/**
 * Die Terminals dieses Fensters: welche Sessions eines haben, in welcher
 * Reihenfolge sie anhängen und ihr Aufbau, auch der der neuen Session. Was der
 * Hauptbereich zeigt, hält `stores/view.ts` (user-interface/02); in welches Feld
 * eine Session kommt, `stores/session-panes.ts` (oberflaechen-architektur/03).
 */
export const useTerminalsStore = defineStore('terminals', () => {
  /** Ohne Claude Code öffnen Start und Fortsetzen das Fenster zur Fehlerbehebung (app-rahmen/32). */
  const startup = useStartupStore()
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  const viewPanes = useViewPanesStore()
  const viewOpen = useViewOpenStore()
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
  /** Nach der alten ID: die neue, zu der das Terminal zog (`followRenamed`). */
  const movedTo = new Map<SessionId, SessionId>()

  /**
   * Terminals ohne Prozess. Sie zeigen ihre Meldung, bis man ihr Vollbild
   * verlässt oder die Session nicht mehr hier läuft.
   */
  const failed = new Set<SessionId>()
  /** Aufbau, vorab Getipptes und Versuche je Terminal; „Erneut versuchen“ verwirft die Meldung. */
  const { builds, attempts, typeAhead, typeEarly, buildStarted, buildProgress, takeTyped, buildEnded, retryAttach } =
    useTerminalBuilds(newSession, (sessionId) => failed.delete(sessionId))
  const attachTurns = useAttachTurns((sessionId) => attempts.get(sessionId) ?? 0)
  /** Sessions, die gerade fortgesetzt werden. */
  const resuming = shallowReactive(new Set<SessionId>())
  /** Nach der ID der Session, warum das Fortsetzen scheiterte, mit der Art (reliability/09). */
  const resumeFailures = shallowReactive(new Map<SessionId, Failure>())
  /** Die Sessions, wie `syncWithSessions` sie zuletzt bekommen hat. */
  let lastSessions: Session[] = []
  /** Je Session die aktuelle Verbindung ihres Terminals (`useTerminalConnectionsStore`, terminal/79). */
  const connections = useTerminalConnectionsStore().sessions
  const { newFocusIntent, guardFocusOrder, showElsewhere, leaveToOtherWindow } = useSessionWindowFocus(remove)
  function replaced(sessionId: SessionId): boolean {
    if (openIds.value.includes(sessionId)) return false
    const location = known(sessionId)?.location
    if (location === 'app' || location === 'background') return false
    return lastSessions.some(({ id, replaces }) => id !== sessionId && replaces?.includes(sessionId))
  }

  /** Die Session, wie `syncWithSessions` sie zuletzt bekommen hat. */
  function known(sessionId: SessionId): Session | undefined {
    return lastSessions.find(({ id }) => id === sessionId)
  }

  /** Das Terminal der Session steht in einem Feld, auch in einem Tab dahinter (ein Zuhause, app-rahmen/94). */
  const shownInPane = (sessionId: SessionId): boolean => viewTabs.paneOfTerminal(sessionId) !== undefined
  /**
   * Die Session gehört zu diesem Fenster: ihr Terminal ist hier offen, oder es hat ein Feld in einem seiner Tabs, auch
   * einem dahinter, der es noch nicht angehängt hat. Dann geht es nicht ins andere Fenster (`showElsewhere`).
   */
  const isHere = (sessionId: SessionId): boolean => openIds.value.includes(sessionId) || shownInPane(sessionId)

  function remove(sessionId: SessionId): void {
    failed.delete(sessionId)
    openIds.value = openIds.value.filter((id) => id !== sessionId)
    // Endet die Session in einem Feld, geht ihr Platz an den Nachbarn; im Vollbild geht das Vollbild.
    const pane = viewTabs.paneOfTerminal(sessionId)
    if (pane === undefined || viewPanes.keepMissing([pane])) return
    void view.navigate({ type: 'drop-pane', pane }, { ask: false })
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
      if (viewTabs.paneOfSession(left.id) === undefined) resumeFailures.delete(left.id)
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
    void viewOpen.open(content)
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

  /** Die Seitenleiste hängt ein Terminal selbst an; im Workspace folgt es der bestätigten Navigation. */
  function contentFor(session: Session): Extract<Content, { kind: 'session' }> {
    const content = sessionContent(session)
    if (!content.reading) add(content.id)
    return content
  }

  /**
   * Eintritt und Austritt (user-interface/10): Zeigt ein Feld ein Terminal, gibt es das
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

  const { followReadings } = useReadingFollow({
    add,
    replaceIn,
    leave: back,
    heldByResume: (id) => resuming.has(id) || resumeFailures.has(id)
  })

  /** Das Feld mit der Session in einem Tab des Fensters, vorn oder dahinter (ein Zuhause, app-rahmen/92). */
  function paneIn(sessionId: SessionId): Pane | undefined {
    return viewTabs.tabPanes.find(({ content }) => content?.kind === 'session' && content.id === sessionId)
  }

  /** Die Session als Leseansicht: in ihrem Feld, wenn es sie schon so zeigt, sonst in einem neuen (terminal/35). */
  function openReading(sessionId: SessionId): void {
    const pane = paneIn(sessionId)
    if (pane?.content?.kind === 'session' && pane.content.reading) viewPanes.activate(pane.id)
    else showBeside({ kind: 'session', id: sessionId, reading: true })
  }

  function show(sessionId: SessionId): void {
    // Jede Session ist höchstens einmal offen: Ist sie schon in einem Feld, wird dieses aktiv, auch in einem Tab dahinter (app-rahmen/92).
    const pane = paneIn(sessionId)
    // Eine native Session hat kein Terminal, das Feld zeigt ihren Chat (workflows/82).
    const native = known(sessionId)?.kind === 'native'
    if (!native) add(sessionId)
    if (pane !== undefined) {
      const asTerminal: NavigationStep[] =
        !native && pane.content?.kind === 'session' && pane.content.reading
          ? [{ type: 'replace', pane: pane.id, content: { kind: 'session', id: sessionId, reading: false } }]
          : []
      void view.navigate([...asTerminal, { type: 'activate', pane: pane.id }])
      return
    }
    // Sonst bekommt sie ein neues Feld; das aktive bleibt (terminal/35).
    showBeside({ kind: 'session', id: sessionId, reading: native })
  }

  /**
   * Was im Hintergrund läuft, bekommt hier ein Terminal, ohne ins Vollbild zu
   * wechseln. Archivierte haben keine Kachel und werden nicht angehängt.
   */
  function syncWithSessions(sessions: Session[]): void {
    followRenamed(sessions)
    // Die Tabs dahinter folgen neuen IDs und verlieren Archiviertes; was die Liste noch nicht kennt, bleibt, die Shells des Fensters auch.
    const durable = view.arrangement?.durable
    viewTabs.refreshHidden(
      resolveWith(sessions, (session) => isReadOnly(session) || (!!durable && !openIds.value.includes(session.id)), {
        keepUnknown: true,
        shells: useShellsStore().ids
      })
    )
    for (const { id, archived, location } of sessions) {
      // Beim Fortsetzen entscheidet `resume`, wann das Terminal entsteht: sonst
      // hinge es versteckt neben der Leseansicht an und baute sich im Feld neu auf.
      if (location === 'background' && !archived && !resuming.has(id)) add(id)
      // Läuft sie nirgends oder in einem fremden Terminal, zählt der Fehler
      // nicht mehr. Wechselt sie wieder in den Hintergrund, hängt sich die App
      // neu an.
      const gone = location === 'nowhere' || location === 'terminal'
      if (gone && failed.has(id) && !shownInPane(id)) remove(id)
    }
    followReadings(sessions, lastSessions)
    lastSessions = sessions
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
    connections.close({ sessionId: old })
    movedTo.set(old, next)
    openIds.value = ids.includes(next) ? ids.filter((id) => id !== old) : ids.map((id) => (id === old ? next : id))
    failed.delete(old)
    void view.navigate({ type: 'follow', from: old, to: next }, { ask: false })
  }

  async function resumeNative(session: Session) {
    const result = await api.native
      .resume(session.unclear ? { sessionId: session.id, confirmLost: true } : session.id)
      .catch(() => undefined)
    if (!result || 'reason' in result)
      notices.showNotice(
        result && 'register' in result
          ? m().failures.stop.register
          : result?.reason === 'storage'
            ? m().failures.newSession.storage
            : m().sessionDialogs.newSession.native.resumeFailed
      )
    newFocusIntent()
    openReading(session.id)
  }

  /**
   * Setzt eine beendete Session fort und zeigt sie im Vollbild. Scheitert das,
   * zeigt die Leseansicht die Meldung. Wer inzwischen woanders ist, bleibt dort.
   */
  async function resume(sessionId: SessionId): Promise<void> {
    const selected = known(sessionId)
    if (selected?.kind === 'native') return resumeNative(selected)
    if (resuming.has(sessionId) || !startup.requireClaude()) return
    const stillWanted = newFocusIntent()
    resuming.add(sessionId)
    resumeFailures.delete(sessionId)
    const result = await api.sessions
      .resume(sessionId)
      .catch((error: unknown) => ({ outcome: 'failed' as const, failure: readableFailure(error) }))
    resuming.delete(sessionId)
    if (result.outcome === 'elsewhere') {
      await showElsewhere(sessionId, stillWanted, true)
      return
    }
    if (result.outcome === 'failed') {
      // Das Terminal hat für die Meldung keinen Platz: Sein Feld zeigt die Leseansicht.
      readIn(viewTabs.paneOfTerminal(sessionId), sessionId)
      resumeFailures.set(sessionId, result.failure)
      return
    }
    // Ein gescheitertes Terminal hat keinen Prozess mehr. Es entsteht neu; sein Feld bleibt.
    if (failed.has(sessionId)) {
      readIn(viewTabs.paneOfTerminal(sessionId), sessionId)
      remove(sessionId)
      await nextTick()
    }
    add(sessionId)
    const pane = viewTabs.paneOfSession(sessionId)
    if (pane !== undefined) replaceIn(pane, { kind: 'session', id: sessionId, reading: false })
  }

  /** Das Feld zeigt die Session als Leseansicht statt als Terminal. */
  function readIn(pane: PaneId | undefined, sessionId: SessionId): void {
    if (pane !== undefined) replaceIn(pane, { kind: 'session', id: sessionId, reading: true })
  }

  /** Nimmt der Session das Terminal. War sie im Vollbild, kommt die Leseansicht. */
  function showStopped(sessionId: SessionId): void {
    readIn(viewTabs.paneOfTerminal(sessionId), sessionId)
    remove(sessionId)
  }

  /**
   * Das Terminal der Session ist abgebaut: Sein `claude attach` endet, die Session
   * läuft weiter. Zog es zu einer neuen ID (nach `/clear`), nennt die Meldung diese;
   * deren Anhängen wartet auf das Ende (terminal/28).
   */
  function detach(sessionId: SessionId, connection: string): void {
    const next = movedTo.get(sessionId)
    movedTo.delete(sessionId)
    api.terminal.detach({ sessionId, connection, ...(next !== undefined && { movedTo: next }) })
  }

  function fail(sessionId: SessionId): void {
    failed.add(sessionId)
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  const follow = followOnce(() => [
    // Ein anderes Fenster hat hierher geführt. Die Session soll zu sehen sein.
    api.terminal.onShow((sessionId) => {
      if (replaced(sessionId)) return
      dialogs.close('app-search')
      show(sessionId)
    }),
    // Jedes Ende ohne Schlüssel; hier zählen nur die Terminals von Sessions.
    api.terminal.onExit(({ sessionId, connection, exit, stopping }) => {
      if (sessionId === undefined || replaced(sessionId)) return
      const end = connections.end(
        {
          sessionId,
          exit,
          ...(connection !== undefined && { connection }),
          ...(stopping !== undefined && { stopping })
        },
        Date.now()
      )
      if (end === 'stopped') showStopped(sessionId)
      // Ohne Fehler: getrennt mit Ctrl+Z oder die Session ist beendet. War sie
      // im Vollbild, sagt ein Hinweis im Raster, warum die Ansicht wechselte.
      else if (end === 'exited') {
        const shown = shownInPane(sessionId)
        remove(sessionId)
        if (shown) notices.showNotice(m().environment.terminal.endedHere(titleOf(known(sessionId))))
      } else if (typeof end === 'object') {
        if (end.notify) notices.showNotice(m().environment.terminal.reconnected)
        retryAttach(sessionId)
      } else if (end === 'failed') fail(sessionId)
    })
  ])

  return {
    openIds,
    known,
    activate,
    leave: back,
    add,
    contentFor,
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
    retryAttach(sessionId: SessionId) {
      if (builds.get(sessionId)?.restartBlocked) api.terminal.reconnect()
      retryAttach(sessionId)
    },
    detach,
    fail,
    follow,
    syncWithSessions,
    leaveToOtherWindow,
    newFocusIntent,
    guardFocusOrder,
    showElsewhere,
    isHere,
    /** Eine andere Session hat sie abgelöst, etwa nach `/clear`. */
    replaced,
    paneIn,
    replaceIn,
    openReading,
    show,
    ...attachTurns
  }
})
