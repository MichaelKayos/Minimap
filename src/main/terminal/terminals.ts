/**
 * Baustein „Terminal“: der Zugang zu den Sessions (Start, Fortsetzen, Beenden,
 * Umbenennen, Anhängen) und der Lebenszyklus ihrer Terminals, auch der
 * Start-Terminals und der Shells (Terminals ohne Claude, terminal/42). Was wann geschieht, entscheidet `nextAccess`
 * (`shared/sessions/session-access.ts`, sessions/48) mit `next` aus
 * `shared/terminal/terminal-lifecycle.ts` darin. Hier steht `dispatch`, der
 * einzige Ausführer ihrer Wirkungen (architecture/70, terminal/29), mit dem Zustand
 * im Objekt aus `createTerminals`, das der Zusammenbau einmal anlegt. Was eine
 * Wirkung an einer PTY tut: `terminal-runtime.ts`; die Schritte des Anhängens:
 * `attach-attempt.ts`; das Bild eines Terminals: `screen-requests.ts`; der eine
 * Weg hinein (Schreiben, Größe, Schließen): `terminal-control.ts`.
 */
import { failureOf, type Failure } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import type { PathPlatform } from '../../shared/path-containment'
import type { ResumeSessionResult, StopSessionResult } from '../../shared/session'
import { nextAccess, noAccess, type AccessEffect, type AccessEvent } from '../../shared/sessions/session-access'
import { isChanging, isResuming, resumingOwner } from '../../shared/sessions/session-access-queries'
import { endingOf, type LifecycleEffect, type LifecycleEvent } from '../../shared/terminal/terminal-lifecycle'
import type { Connection, WindowConnection } from '../ports/connection'
import type { AttachSessionResult, ShellKept, TerminalScreen, TerminalSize } from '../../shared/terminal'
import { keptShellsOf } from './shell-queries'
import { shellAccess } from './shell-access'
import type { AttachId } from '../adapters/claude-cli'
import type { RenameTerminal } from '../rename'
import type { Disposable } from '../ports/disposable'
import type { EventSink } from '../ports/event-sink'
import { WindowPart, type ScopeOf } from '../page/connection-scope'
import { attachAdmission, attachAttempt, type AttachSteps, type AttemptRun } from './attach-attempt'
import { createScreenRequests } from './screen-requests'
import { createOpenStarts } from './open-starts'
import { accessPerformers } from './access-performers'
import { createBackgroundLeases } from './background-leases'
import {
  announceTerminal,
  endedPayload,
  forgetUnknown,
  openAttachPty,
  openShellPty,
  shellOpeningEvent,
  pendingExitsOf,
  publishTerminalData,
  trackPty,
  type AttachTarget,
  type PtyParts,
  type Runtime,
  type RuntimeParts,
  type ShellOpening,
  type Spawn
} from './terminal-runtime'
import type { ConnectionId, SessionId, TerminalId } from '../../shared/brands'
import type { StartedJob } from '../../shared/sessions/session-access-model'
import type { SessionOwnership } from '../providers'
import { createDirectCommands, type DirectCommand } from './direct-commands'
import { terminalOwnership, typingAccess } from './terminal-ownership'
import { terminalControl } from './terminal-control'
import { terminalToShowOf, terminalTreesOf } from './terminal-trees'

/** Ein Fortsetzen, bis sein Ergebnis da ist. */
interface ResumeRun {
  result: Promise<ResumeSessionResult>
  run(): void
  cancel(): void
}

/** Was die Terminals von außen brauchen. Kommt aus dem Zusammenbau (app/compose.ts). */
interface TerminalParts extends PtyParts {
  ownership?: SessionOwnership
  /** Der Bereich eines Fensters: Was es hält, endet mit ihm (`page/connection-scope.ts`). */
  scopeOf: ScopeOf
  /**
   * Die Ordner der Worktrees einer Umgebung (worktree-management/08): Ein Start
   * dort hält das Anhängen in der Umgebung auf und umgekehrt. Ohne Angabe keine.
   */
  worktreeRootsOf?(environmentPath: string): readonly string[]
  /** Hier entsteht `terminal.ended` (erweiterungen/14): Jede PTY endet über `dispatch`. */
  events?: Pick<EventSink, 'publish'> | undefined
}

export type Terminals = ReturnType<typeof createTerminals>

/** Ein `claude attach` der Session endet noch: Daneben startet kein neues, und kein Beenden beginnt. */
const detachIncomplete = (): Failure => ({ kind: 'busy', message: messages().failures.stop.detachIncomplete })

/**
 * Beendet einen Start (`beginStart`); mit `session` ist die neue Session dem
 * Fenster reserviert. `hold`: ein Ordner, den der Start erst später kennt, etwa
 * der eines neuen Worktrees; ab dann zählt er für `isStartingIn`.
 */
type StartEnd = ((session?: StartedJob & { directCommand?: DirectCommand }) => void) & {
  hold: (folder: string) => void
}

/** Die Terminals und der Zugang zu den Sessions eines Prozesses. */
export function createTerminals({
  scopeOf,
  ownership,
  worktreeRootsOf = () => [],
  events,
  ...ptyParts
}: TerminalParts) {
  /** Der Zugang zu allen Sessions, mit dem Lebenszyklus der Terminals darin. */
  let state = noAccess
  const writers = terminalOwnership(() => state, ownership)
  /** Die PTYs, die der Lebenszyklus kennt, nach ihrer Nummer. */
  const runtimes = new Map<number, Runtime>()
  /** Was ein Fenster hält, endet mit seinem Bereich. */
  const windows = new WindowPart<Disposable>()
  let changed: (exitedId?: SessionId) => void = () => {}
  /** Nummern für Starts, Fortsetzen und Anhängen. */
  let lastId = 0
  const attempts = new Map<number, AttemptRun>()
  /** Ein Ergebnis je Fortsetzungsversuch; ein Doppelklick bekommt das laufende. */
  const resumes = new Map<number, ResumeRun>()
  /** Das laufende Beenden je Session. */
  const stops = new Map<string, Promise<StopSessionResult>>()
  const screens = createScreenRequests()
  const directCommands = createDirectCommands()

  const perform = accessPerformers(runtimes, attempts, resumes, (exitedId) => changed(exitedId))

  /** Gilt das Ereignis und führt aus, was daraus folgt. Danach vergessene PTYs fallen heraus. */
  function dispatch(event: AccessEvent, spawn?: Spawn): readonly AccessEffect[] {
    const step = nextAccess(state, event)
    state = step.state
    // Das Ende jeder PTY, jeder Art, kommt einmal hier vorbei; danach kann `forgetUnknown` sie vergessen.
    const ended = event.type === 'terminal' && event.event.type === 'exit' ? event.event : undefined
    const own = ended && runtimes.get(ended.pty)
    if (ended && own) events?.publish('terminal.ended', endedPayload(own, ended.exit))
    for (const effect of step.effects)
      (perform[effect.kind] as (effect: AccessEffect, spawn?: Spawn) => void)(effect, spawn)
    forgetUnknown(runtimes, state.terminals)
    if (event.type !== 'terminal' || event.event.type === 'exit') writers.reconcile()
    return step.effects
  }

  const dispatchTerminal = (event: LifecycleEvent, spawn?: Spawn): readonly AccessEffect[] =>
    dispatch({ type: 'terminal', event }, spawn)

  /**
   * Was das Fenster hält (Terminals, Starts, Reservierungen, Fortsetzen,
   * Anhängen), endet mit seinem Bereich (Schließen, Absturz, Neuladen). Lädt es
   * neu, bleiben seine Shells (terminal/48) und direkten Terminals (terminal/73) und gehören sofort dem neuen
   * Bereich: Schließt das Fenster danach, enden sie mit ihm, ohne auf die Frist zu warten. Besitzer ist die
   * Kennung der Verbindung (architecture/112), die beim Neuladen bleibt und nach dem Schließen nie wiederkommt.
   */
  function endWithWindow(owner: Connection, scope = scopeOf(owner)): void {
    windows.of(scope, () => ({
      dispose() {
        directCommands.clearForOwner(owner.id)
        if (!scope.reloading) return void dispatch({ type: 'window-gone', owner: owner.id })
        dispatch({ type: 'window-gone', owner: owner.id, reload: true })
        if (!owner.isClosed()) endWithWindow(owner)
      }
    }))
  }

  /** Die PTY, die gerade das offene Terminal der Session ist. */
  function attachedRuntime(sessionId: SessionId): Runtime | undefined {
    const open = state.terminals.attached[sessionId]
    return open && runtimes.get(open.pty)
  }

  const isAttached = (sessionId: SessionId): boolean => sessionId in state.terminals.attached
  const isDirectTerminal = (sessionId: SessionId): boolean =>
    sessionId in state.terminals.attached && state.terminals.attached[sessionId]?.attachId === undefined
  const backgroundLeases = createBackgroundLeases()
  const mayEnter = (id: SessionId) => !backgroundLeases.has(id) && writers.enter(id)
  const hasTerminalWork = (sessionId: SessionId): boolean =>
    isAttached(sessionId) || endingOf(state.terminals, sessionId).length > 0

  /** Wartet, bis ein getrenntes `attach` der Session zu Ende ist (oder die App nicht länger wartet). */
  async function terminalsEnded(sessionId: SessionId): Promise<void> {
    await Promise.all(endingOf(state.terminals, sessionId).map((pty) => runtimes.get(pty)?.settled))
  }

  /**
   * Hängt die Session für `asking` an, wenn der Zugang es erlaubt (`nextAccess`).
   * `attached: false`: Ein anderes Fenster hat sie reserviert, fortgesetzt oder offen,
   * oder die Seite lud beim Warten neu.
   */
  function attachSession(
    sessionId: SessionId,
    size: TerminalSize,
    asking: WindowConnection,
    steps: AttachSteps
  ): Promise<AttachSessionResult> {
    if (!mayEnter(sessionId)) return Promise.resolve({ ok: true, attached: false })
    const attempt = ++lastId
    // Der Seitenaufruf, der fragt, vor allem Warten: Lädt die Seite neu, ist er zu Ende (terminal/23).
    const scope = scopeOf(asking)
    const { run, result } = attachAttempt({
      attempt,
      steps,
      dispatch,
      forget: () => attempts.delete(attempt),
      busy: detachIncomplete,
      admit(target, generation) {
        const existing = attachedRuntime(sessionId)
        const effects = dispatch(
          {
            type: 'attach-admit',
            attempt,
            generation,
            ...(target.attachId !== undefined && { attachId: target.attachId }),
            size
          },
          (effect) =>
            openAttachPty(
              ptyParts,
              target.discoverSessionId ? { ...target, onDiscovered: () => changed() } : target,
              { ...effect, connection: steps.connection },
              asking,
              dispatchTerminal
            )
        )
        const otherConnection =
          existing?.owner.id === asking.id && steps.connection !== undefined && existing.connection !== steps.connection
        return attachAdmission(effects, otherConnection, detachIncomplete)
      }
    })
    attempts.set(attempt, run)
    dispatch({
      type: 'attach-begin',
      attempt,
      sessionId,
      owner: asking.id,
      ...(steps.connection !== undefined && { connection: steps.connection }),
      ...(steps.environment !== undefined && {
        environment: steps.environment,
        folders: worktreeRootsOf(steps.environment)
      })
    })
    // Nach dem Eintrag: Ist der Bereich schon zu Ende, gilt das sofort auch für dieses Anhängen.
    endWithWindow(asking, scope)
    return result
  }

  /** Die offenen Starts mit den Ordnern aus `also` (worktree-management/11, `open-starts.ts`). */
  const openStarts = createOpenStarts()

  /**
   * Ein Start einer neuen Session beginnt. Das Ergebnis beendet ihn; mit
   * `session` ist die neue Session dem Fenster reserviert, bis es sie anhängt.
   * `also`: Ordner, in denen sie arbeiten wird, die die Worktrees der Umgebung
   * noch nicht nennen, etwa der Ort eines neuen Worktrees (worktree-management/04).
   */

  function beginStart(
    owner: Connection,
    environment: string,
    pathPlatform: PathPlatform,
    also: readonly string[] = []
  ): StartEnd {
    const start = ++lastId
    openStarts.add(start, also, pathPlatform)
    dispatch({
      type: 'start-begin',
      start,
      owner: owner.id,
      environment,
      folders: [...worktreeRootsOf(environment), ...also],
      platform: pathPlatform
    })
    const end = (session?: StartedJob & { directCommand?: DirectCommand }): void => {
      openStarts.end(start)
      const keep = session && !owner.isClosed() && mayEnter(session.id)
      if (keep && session.directCommand) directCommands.set(session.id, owner.id, session.directCommand)
      dispatch({ type: 'start-done', start, ...(keep && { session }) })
      if (keep) endWithWindow(owner)
    }
    return Object.assign(end, { hold: (folder: string) => openStarts.hold(start, folder) })
  }

  /** Setzt die Session erst fort, wenn der bisherige Schreiber nachweislich endete. */
  function beginResume(
    sessionId: SessionId,
    owner: WindowConnection,
    run: () => Promise<
      { attachId?: AttachId | undefined; directCommand?: DirectCommand | undefined } | { failure: Failure }
    >
  ): Promise<ResumeSessionResult> {
    const failBusy = (): ResumeSessionResult => ({ outcome: 'failed', failure: detachIncomplete() })
    const scope = scopeOf(owner)
    if (!scope.alive) return Promise.resolve(failBusy())
    if (!mayEnter(sessionId)) return Promise.resolve({ outcome: 'elsewhere' })
    const id = ++lastId
    let resolve!: (value: ResumeSessionResult | Promise<ResumeSessionResult>) => void
    const result = new Promise<ResumeSessionResult>((complete) => (resolve = complete))
    const finish = (outcome: ResumeSessionResult, attachId?: AttachId, directCommand?: DirectCommand): void => {
      resumes.delete(id)
      const keep = outcome.outcome === 'resumed' && !owner.isClosed()
      if (keep && directCommand) directCommands.set(sessionId, owner.id, directCommand)
      dispatch({
        type: 'resume-done',
        resume: id,
        sessionId,
        keep,
        ...(attachId && { attachId }),
        ...(directCommand && { direct: true as const })
      })
      resolve(outcome)
    }
    resumes.set(id, {
      result,
      run: () =>
        void run().then(
          (reply) =>
            'failure' in reply
              ? finish({ outcome: 'failed', failure: reply.failure })
              : finish({ outcome: 'resumed' }, reply.attachId, reply.directCommand),
          (error: unknown) => finish({ outcome: 'failed', failure: failureOf(error) })
        ),
      cancel: () => finish(failBusy())
    })
    const effects = dispatch({ type: 'resume-begin', resume: id, sessionId, owner: owner.id })
    const refused = effects.find((effect) => effect.kind === 'resume-refused' || effect.kind === 'resume-joined')
    if (refused) {
      resumes.delete(id)
      if (refused.kind === 'resume-joined') resolve(resumes.get(refused.resume)!.result)
      else
        resolve(
          refused.reason === 'busy' ? failBusy() : { outcome: refused.reason === 'attached' ? 'resumed' : 'elsewhere' }
        )
    } else endWithWindow(owner, scope)
    return result
  }

  /**
   * Beendet die Session mit `run`. Der Eintrag entsteht ohne Warten: So kommt
   * kein Anhängen dazwischen. Läuft schon ein Beenden, gilt dessen Ergebnis.
   */
  function stopSession(sessionId: SessionId, run: () => Promise<StopSessionResult>): Promise<StopSessionResult> {
    if (!mayEnter(sessionId)) return Promise.resolve({ ok: false, failure: detachIncomplete() })
    const effects = dispatch({ type: 'stop-begin', sessionId })
    if (effects.some((effect) => effect.kind === 'stop-joined')) return stops.get(sessionId)!
    if (effects.some((effect) => effect.kind === 'stop-refused'))
      return Promise.resolve({ ok: false, failure: { kind: 'busy', message: messages().failures.rename.changing } })
    const done = (stopped: boolean): void => {
      stops.delete(sessionId)
      dispatch({ type: 'stop-done', sessionId, ...(stopped && { stopped: true }) })
    }
    const result = Promise.resolve()
      .then(run)
      .then(
        (result) => {
          done(result.ok)
          return result
        },
        (error: unknown) => {
          done(false)
          throw error
        }
      )
    stops.set(sessionId, result)
    return result
  }

  // Nur im unbenutzten Hintergrund. Reserviert vor dem ersten Warten auch gegen lokales Anhängen.
  function withBackgroundLease<T>(id: SessionId, work: () => Promise<T>): Promise<T | undefined> {
    const free = () => !hasTerminalWork(id) && !isChanging(state, id)
    return backgroundLeases.run(id, free, () => writers.withBackgroundLease(id, work))
  }

  const keptShells = (owner: WindowConnection): ShellKept[] => keptShellsOf(state.terminals.shells, runtimes, owner)

  return {
    attachSession,
    beginStart,
    beginResume,
    stopSession,
    withBackgroundLease,

    /**
     * `listener` hört, wenn eine Session in der App auf- oder zugeht. Hat sich ihr
     * `attach` von selbst beendet, bekommt er ihre ID. Der Abbau nimmt ihn wieder ab.
     */
    onAttachmentsChanged(listener: (exitedId?: SessionId) => void): Disposable {
      changed = listener
      return {
        dispose() {
          if (changed === listener) changed = () => {}
        }
      }
    },

    isAttached,
    isDirectTerminal,
    /**
     * Das direkte Terminal der Session, das die App beim Neuladen dieses
     * Fensters hält: Die neue Seite hängt es wieder an, ohne neuen Prozess (terminal/73).
     */
    heldDirect(sessionId: SessionId, asking: WindowConnection): AttachTarget | undefined {
      const open = state.terminals.attached[sessionId]
      return open?.away && open.owner === asking.id ? runtimes.get(open.pty)?.direct : undefined
    },
    takeDirectCommand: (sessionId: SessionId, owner: WindowConnection): DirectCommand | undefined =>
      directCommands.take(sessionId, owner.id),
    /** Auch ein schon getrenntes `attach` kann noch im Anlaufen sein. */
    hasTerminalWork,
    /** Das Fenster, in dem die Session offen ist. */
    terminalOwner: (sessionId: SessionId): WindowConnection | undefined => attachedRuntime(sessionId)?.owner,
    /**
     * Ob gerade eine neue Session in `folder` oder darunter startet, etwa in
     * einem vorhandenen Worktree (worktree-management/11: Aufräumen wartet darauf).
     */
    isStartingIn: openStarts.isStartingIn,
    /** Die Session wird gerade fortgesetzt, oder ihr Fenster hängt sie gleich an. */
    isResuming: (sessionId: SessionId): boolean => isResuming(state, sessionId),
    /** Das Fenster (seine `id`), das die Session fortsetzt und noch nicht angehängt hat. */
    resumingWindow: (sessionId: SessionId): ConnectionId | undefined => resumingOwner(state, sessionId),
    /** Die App setzt die Session gerade fort oder beendet sie. */
    isChanging: (sessionId: SessionId): boolean => isChanging(state, sessionId),
    isStopping: (sessionId: SessionId): boolean => sessionId in state.stopping,
    /** Ob gerade irgendeine Session beendet wird; dann wartet das Beenden der App darauf (app-rahmen/37). */
    anyStopping: (): boolean => Object.keys(state.stopping).length > 0,
    /** Wartet auf jedes laufende Beenden. `false`: Mindestens eines ist gescheitert. */
    async stopsSucceeded(): Promise<boolean> {
      const results = await Promise.allSettled(stops.values())
      return results.every((result) => result.status === 'fulfilled' && result.value.ok)
    },
    ...typingAccess(mayEnter, dispatch),
    /**
     * Der eine Weg in jedes Terminal (terminal/76): `write`, `resize`, `ack` und `close`
     * für Sessions, Shells und Start-Terminals, nach `TerminalId` (terminal/77),
     * geprüft gegen Besitz und `nextAccess`.
     */
    ...terminalControl(
      dispatch,
      dispatchTerminal,
      (sessionId) => attachedRuntime(sessionId)?.connection,
      () => state.terminals
    ),
    /** Nach `/clear` (`clearedFrom`): Das `attach` der alten ID endet, bevor eines für `movedTo` startet (terminal/32). */
    clearedTerminal(sessionId: SessionId, movedTo: SessionId): void {
      dispatchTerminal({ type: 'cleared', sessionId, movedTo })
    },

    observeOutput(id: SessionId, changed: () => void) {
      return attachedRuntime(id)?.pty.onData(() => changed())
    },
    /** Nur das Fenster, das gefragt wurde, darf antworten. */
    terminalScreenReceived(requestId: number, screen: TerminalScreen, from: WindowConnection): void {
      screens.received(requestId, screen, from)
    },
    /**
     * Das `attach` der Session für die automatisierte Eingabe. Lesen und Tippen gelten nur diesem:
     * Ist es durch ein anderes ersetzt, geschieht nichts mehr.
     */
    terminalForInput(sessionId: SessionId): (RenameTerminal & { identity?: string }) | undefined {
      const attachment = attachedRuntime(sessionId)
      if (!attachment) return undefined
      const isCurrent = (): boolean => attachedRuntime(sessionId) === attachment
      return {
        identity: attachment.terminalId,
        screen: async () => (isCurrent() ? screens.ask(attachment.owner, sessionId, attachment.connection) : undefined),
        // Derselbe Weg wie `write` (terminal/76): Ein gehaltenes Terminal (`away`) nimmt nichts an.
        write(data) {
          if (!isCurrent()) return false
          const event = { type: 'write', sessionId, owner: attachment.owner.id, data, automated: true } as const
          return dispatchTerminal(event).some((effect) => effect.kind === 'write')
        }
      }
    },

    terminalsEnded,
    /**
     * Beendet vor dem Beenden der Session ihr `attach`, in welchem Fenster es auch
     * ist, und wartet auf sein Ende, auch wenn die App es schon vorher getrennt hat:
     * Fängt `claude attach` erst danach an, weckt es die Session wieder auf.
     * `busy`: Es endete nicht rechtzeitig; dann beginnt kein Beenden.
     */
    async closeTerminal(sessionId: SessionId): Promise<Failure | undefined> {
      dispatchTerminal({ type: 'close', sessionId })
      await terminalsEnded(sessionId)
      return endingOf(state.terminals, sessionId).length ? detachIncomplete() : undefined
    },
    detachAllTerminals(): void {
      dispatchTerminal({ type: 'detach-all' })
    },
    pendingTerminalExits: () => pendingExitsOf(state.terminals, runtimes),

    /**
     * Öffnet das Start-Terminal `requestId` des Fensters; ein laufendes mit
     * derselben Nummer endet. `open` startet die PTY; was es dem Fenster zeigt,
     * geht über `show` (mit Flusskontrolle, terminal/78). Es endet mit dem Bereich
     * des Fensters. Das Ergebnis ist seine Nummer für `stopStartTerminal`.
     */
    openStartTerminal(
      owner: WindowConnection,
      requestId: number,
      size: TerminalSize,
      open: (size: TerminalSize, show: (data: string) => void) => RuntimeParts
    ) {
      const effects = dispatchTerminal({ type: 'start', owner: owner.id, requestId, size }, (effect) => {
        const tracked: Runtime = trackPty(
          effect.pty,
          open(effect.size, (data) => publishTerminalData(tracked, 'live', data)),
          dispatchTerminal,
          ptyParts
        )
        announceTerminal(tracked)
        return tracked
      })
      endWithWindow(owner)
      return effects.find((effect): effect is Extract<LifecycleEffect, { kind: 'spawn' }> => effect.kind === 'spawn')!
        .pty
    },
    /** Die App beendet genau diesen Start (`openStartTerminal`). */
    stopStartTerminal(pty: number): void {
      dispatchTerminal({ type: 'start-stop', pty })
    },

    /**
     * Öffnet die Shell `shellId` des Fensters mit `command` in `cwd` (terminal/42).
     * Läuft sie schon, startet nichts; ihre Flusskontrolle beginnt neu, denn das
     * alte Terminal bestätigt nichts mehr (terminal/42). Nach dem Neuladen bekommt
     * die neue Seite ihren Puffer, eine beendete auch ihr Ende (terminal/48). Sie
     * endet mit dem Bereich des Fensters.
     * Ihre Ausgabe geht ohne Filter ans Fenster: Eine Shell zeigt alles von Anfang an.
     * Mit Flusskontrolle: Bestätigt das Fenster zu lange nichts, liest die PTY nicht weiter.
     */
    openShell(
      owner: WindowConnection,
      shellId: string,
      size: TerminalSize,
      opening: ShellOpening
    ): { shell: string; folder: string } {
      const { command, cwd } = opening
      dispatchTerminal(shellOpeningEvent(owner, shellId, size, opening), (effect) =>
        openShellPty(ptyParts, { owner, shellId, opening }, effect, () => runtimes.get(effect.pty), dispatchTerminal)
      )
      endWithWindow(owner)
      // Eine schon offene behält, womit und wo sie startete.
      const kept = keptShells(owner).find((one) => one.shellId === shellId)
      return kept ? { shell: kept.shell, folder: kept.folder } : { shell: command.name, folder: cwd }
    },
    shellsOf: keptShells,
    ...shellAccess(() => state.terminals.shells, runtimes),
    /** Die offenen Terminals mit den Prozessen darunter, für den Systemmonitor (systemmonitor/02). */
    processTrees: () => terminalTreesOf(state.terminals, runtimes),
    /** Wohin „Zeigen“ im Systemmonitor für dieses Terminal führt. */
    terminalToShow: (terminalId: TerminalId) => terminalToShowOf(state.terminals, runtimes, terminalId)
  }
}
