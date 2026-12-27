import { shallowReactive, type ShallowRef } from 'vue'
import type { SessionId } from '../../../shared/brands'
import * as steps from '../sessions/start-steps'
import { useTerminalTypeahead } from './use-terminal-typeahead'

/** Was der Aufbau von der neuen Session ohne ID braucht (`NewSessionState` in `sessions/new-session-state.ts`). */
interface NewSessionBuild {
  requestId: number
  failure?: unknown
  build: steps.Build
}

/**
 * Der Aufbau der Terminals bis zum ersten ruhigen Bild (`start-steps.ts`), für
 * den Store der Terminals: Schritte, vorab Getipptes und die Versuche je
 * Session. `onRetry`: Das Terminal entsteht neu, etwa nach einem Fehler.
 */
export function useTerminalBuilds<S extends NewSessionBuild>(
  newSession: ShallowRef<S | undefined>,
  onRetry: (sessionId: SessionId) => void
) {
  /**
   * Nach der ID der Session ihr Aufbau bis zum ersten ruhigen Bild. Das
   * Terminal trägt ihn ein, solange es lebt (`start-steps.ts`).
   */
  const builds = shallowReactive(new Map<SessionId, steps.Build>())
  /** Nach der ID: wie oft das Terminal neu verbunden wurde. Ein neuer Wert baut es neu. */
  const attempts = shallowReactive(new Map<SessionId, number>())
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

  const typeAhead = useTerminalTypeahead(
    () => newSession.value?.requestId,
    (sessionId) => attempts.get(sessionId),
    changeTyped
  )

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
    event: 'output' | 'waking' | 'service' | 'turn' | 'settled' | 'restart-blocked' | { failure: string },
    attempt: number
  ): void {
    const build = builds.get(sessionId)
    if (!build || (attempts.get(sessionId) ?? 0) !== attempt) return
    const now = performance.now()
    if (event === 'restart-blocked') builds.set(sessionId, { ...build, restartBlocked: true })
    else if (event === 'output') builds.set(sessionId, steps.reach(build, 'drawing', now))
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
    onRetry(sessionId)
    builds.set(sessionId, steps.attachBuild(performance.now()))
    attempts.set(sessionId, (attempts.get(sessionId) ?? 0) + 1)
  }

  return { builds, attempts, typeAhead, typeEarly, buildStarted, buildProgress, takeTyped, buildEnded, retryAttach }
}
