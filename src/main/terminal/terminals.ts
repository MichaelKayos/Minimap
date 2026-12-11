/**
 * Baustein „Terminal“: der Zugang zu den Sessions (Start, Fortsetzen, Beenden,
 * Umbenennen, Anhängen) und der Lebenszyklus ihrer Terminals, auch der
 * Start-Terminals und der Shells (Terminals ohne Claude, terminal/42). Was wann geschieht, entscheidet `nextAccess`
 * (`shared/sessions/session-access.ts`, sessions/48) mit `next` aus
 * `shared/terminal/terminal-lifecycle.ts` darin. Hier steht `dispatch`, der
 * einzige Ausführer ihrer Wirkungen (technik/129, terminal/29), mit dem Zustand
 * im Objekt aus `createTerminals`, das der Zusammenbau einmal anlegt. Was eine
 * Wirkung an einer PTY tut: `terminal-runtime.ts`; die Schritte des Anhängens:
 * `attach-attempt.ts`; das Bild eines Terminals: `screen-requests.ts`.
 */
import { failureOf, type Failure } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import { cwdMatches, type PathPlatform } from '../../shared/path-containment'
import type { ResumeSessionResult, StopSessionResult } from '../../shared/session'
import { nextAccess, noAccess, type AccessEffect, type AccessEvent } from '../../shared/sessions/session-access'
import { isChanging, isResuming, resumingOwner } from '../../shared/sessions/session-access-queries'
import { outputFlow } from '../../shared/terminal/output-flow'
import { startFilter } from '../../shared/terminal/terminal-output'
import { endingOf, type LifecycleEffect, type LifecycleEvent } from '../../shared/terminal/terminal-lifecycle'
import type { Page } from '../ports/page'
import type { AttachSessionResult, ShellKept, TerminalScreen, TerminalSize } from '../../shared/terminal'
import type { ShellCommand } from '../ports/host-platform'
import { ptyEnvironment } from './terminal-pty'
import { shellReplay } from './shell-replay'
import { keptShellsOf, openShellInfo, shellProgramsOf, type ShellProgramOf, type ShellQuery } from './shell-queries'
import type { AttachId } from '../adapters/claude-cli'
import type { RenameTerminal } from '../rename'
import type { Disposable } from '../ports/disposable'
import { WindowPart, type ScopeOf } from '../page/window-scope'
import { attachAdmission, attachAttempt, type AttachSteps, type AttemptRun } from './attach-attempt'
import { createScreenRequests } from './screen-requests'
import {
  forgetUnknown,
  lifecyclePerformers,
  openAttachPty,
  publishShellData,
  trackPty,
  type Performers,
  type PtyParts,
  type Runtime,
  type RuntimeParts,
  type Spawn
} from './terminal-runtime'
import type { SessionId } from '../../shared/brands'

/** Ein Fortsetzen, bis sein Ergebnis da ist. */
interface ResumeRun {
  result: Promise<ResumeSessionResult>
  run(): void
  cancel(): void
}

/** Was die Terminals von außen brauchen. Kommt aus dem Zusammenbau (app/compose.ts). */
interface TerminalParts extends PtyParts {
  /** Der Bereich eines Fensters: Was es hält, endet mit ihm (`page/window-scope.ts`). */
  scopeOf: ScopeOf
  /**
   * Die Ordner der Worktrees einer Umgebung (worktree-management/08): Ein Start
   * dort hält das Anhängen in der Umgebung auf und umgekehrt. Ohne Angabe keine.
   */
  worktreeRootsOf?(environmentPath: string): readonly string[]
}

export type Terminals = ReturnType<typeof createTerminals>

/** Ein `claude attach` der Session endet noch: Daneben startet kein neues, und kein Beenden beginnt. */
const detachIncomplete = (): Failure => ({ kind: 'busy', message: messages().failures.stop.detachIncomplete })

/** Die Terminals und der Zugang zu den Sessions eines Prozesses. */
export function createTerminals({ scopeOf, worktreeRootsOf = () => [], ...ptyParts }: TerminalParts) {
  /** Der Zugang zu allen Sessions, mit dem Lebenszyklus der Terminals darin. */
  let state = noAccess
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

  const perform: Performers<AccessEffect> = {
    ...lifecyclePerformers(runtimes, (exitedId) => changed(exitedId)),
    'look-up': (effect) => attempts.get(effect.attempt)?.['look-up'](effect),
    check: (effect) => attempts.get(effect.attempt)?.check(effect),
    ready: (effect) => attempts.get(effect.attempt)?.ready(effect),
    'attach-admitted'() {},
    'attach-rejected'() {},
    denied: (effect) => attempts.get(effect.attempt)?.denied(effect),
    'resume-run': ({ resume }) => resumes.get(resume)?.run(),
    'resume-cancelled': ({ resume }) => resumes.get(resume)?.cancel(),
    // Diese liest, wer das Ereignis schickte.
    'resume-joined'() {},
    'resume-refused'() {},
    'stop-run'() {},
    'stop-joined'() {},
    'stop-refused'() {},
    'rename-refused'() {}
  }

  /** Gilt das Ereignis und führt aus, was daraus folgt. Danach vergessene PTYs fallen heraus. */
  function dispatch(event: AccessEvent, spawn?: Spawn): readonly AccessEffect[] {
    const step = nextAccess(state, event)
    state = step.state
    for (const effect of step.effects)
      (perform[effect.kind] as (effect: AccessEffect, spawn?: Spawn) => void)(effect, spawn)
    forgetUnknown(runtimes, state.terminals)
    return step.effects
  }

  const dispatchTerminal = (event: LifecycleEvent, spawn?: Spawn): readonly AccessEffect[] =>
    dispatch({ type: 'terminal', event }, spawn)

  /**
   * Was das Fenster hält (Terminals, Starts, Reservierungen, Fortsetzen,
   * Anhängen), endet mit seinem Bereich (Schließen, Absturz, Neuladen). Lädt es
   * neu, bleiben seine Shells (terminal/48) und gehören sofort dem neuen
   * Bereich: Schließt das Fenster danach, enden sie mit ihm, ohne auf die Frist zu warten.
   */
  function endWithWindow(owner: Page, scope = scopeOf(owner)): void {
    windows.of(scope, () => ({
      dispose() {
        if (!scope.reloading) return void dispatch({ type: 'window-gone', owner: owner.id })
        dispatch({ type: 'window-gone', owner: owner.id, reload: true })
        if (!owner.isDestroyed()) endWithWindow(owner)
      }
    }))
  }

  /** Die PTY, die gerade das offene Terminal der Session ist. */
  function attachedRuntime(sessionId: SessionId): Runtime | undefined {
    const open = state.terminals.attached[sessionId]
    return open && runtimes.get(open.pty)
  }

  const isAttached = (sessionId: SessionId): boolean => sessionId in state.terminals.attached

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
    asking: Page,
    steps: AttachSteps
  ): Promise<AttachSessionResult> {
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
        const effects = dispatch({ type: 'attach-admit', attempt, generation, size }, (effect) =>
          openAttachPty(ptyParts, target, { ...effect, connection: steps.connection }, asking, dispatchTerminal)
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

  /**
   * Ein Start einer neuen Session beginnt. Das Ergebnis beendet ihn; mit
   * `session` ist die neue Session dem Fenster reserviert, bis es sie anhängt.
   * `also`: Ordner, in denen sie arbeiten wird, die die Worktrees der Umgebung
   * noch nicht nennen, etwa der Ort eines neuen Worktrees (worktree-management/04).
   */
  /**
   * Die offenen Starts mit den Ordnern aus `also` (worktree-management/11):
   * Ein Start in einem vorhandenen Worktree nennt dessen Pfad, ein neuer
   * Worktree nur den Ordner, in dem er entsteht.
   */
  const openStarts = new Map<number, { folders: readonly string[]; platform: PathPlatform }>()

  function beginStart(
    owner: Page,
    environment: string,
    pathPlatform: PathPlatform,
    also: readonly string[] = []
  ): (session?: { id: SessionId; attachId: AttachId }) => void {
    const start = ++lastId
    openStarts.set(start, { folders: also, platform: pathPlatform })
    dispatch({
      type: 'start-begin',
      start,
      owner: owner.id,
      environment,
      folders: [...worktreeRootsOf(environment), ...also],
      platform: pathPlatform
    })
    return (session) => {
      openStarts.delete(start)
      const keep = session && !owner.isDestroyed()
      dispatch({ type: 'start-done', start, ...(keep && { session }) })
      if (keep) endWithWindow(owner)
    }
  }

  /** Setzt die Session erst fort, wenn der bisherige Schreiber nachweislich endete. */
  function beginResume(
    sessionId: SessionId,
    owner: Page,
    run: () => Promise<{ attachId?: AttachId | undefined }>
  ): Promise<ResumeSessionResult> {
    const failBusy = (): ResumeSessionResult => ({ outcome: 'failed', failure: detachIncomplete() })
    const scope = scopeOf(owner)
    if (!scope.alive) return Promise.resolve(failBusy())
    const id = ++lastId
    let resolve!: (value: ResumeSessionResult | Promise<ResumeSessionResult>) => void
    const result = new Promise<ResumeSessionResult>((complete) => (resolve = complete))
    const finish = (outcome: ResumeSessionResult, attachId?: AttachId): void => {
      resumes.delete(id)
      const keep = outcome.outcome === 'resumed' && !owner.isDestroyed()
      dispatch({ type: 'resume-done', resume: id, sessionId, keep, ...(attachId && { attachId }) })
      resolve(outcome)
    }
    resumes.set(id, {
      result,
      run: () =>
        void run().then(
          ({ attachId }) => finish({ outcome: 'resumed' }, attachId),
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

  const keptShells = (owner: Page): ShellKept[] => keptShellsOf(state.terminals.shells, runtimes, owner)

  return {
    attachSession,
    beginStart,
    beginResume,
    stopSession,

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
    /** Auch ein schon getrenntes `attach` kann noch im Anlaufen sein. */
    hasTerminalWork: (sessionId: SessionId): boolean =>
      isAttached(sessionId) || endingOf(state.terminals, sessionId).length > 0,
    /** Das Fenster, in dem die Session offen ist. */
    terminalOwner: (sessionId: SessionId): Page | undefined => attachedRuntime(sessionId)?.owner,
    /**
     * Ob gerade eine neue Session in `folder` oder darunter startet, etwa in
     * einem vorhandenen Worktree (worktree-management/11: Aufräumen wartet darauf).
     */
    isStartingIn: (folder: string): boolean =>
      [...openStarts.values()].some((open) => open.folders.some((one) => cwdMatches(folder, one, open.platform))),
    /** Die Session wird gerade fortgesetzt, oder ihr Fenster hängt sie gleich an. */
    isResuming: (sessionId: SessionId): boolean => isResuming(state, sessionId),
    /** Das Fenster (seine `id`), das die Session fortsetzt und noch nicht angehängt hat. */
    resumingWindow: (sessionId: SessionId): number | undefined => resumingOwner(state, sessionId),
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
    /** `false`: Die Session wird schon umbenannt. Dann bleibt es beim laufenden. */
    beginRename(sessionId: SessionId): boolean {
      return !dispatch({ type: 'rename-begin', sessionId }).some((effect) => effect.kind === 'rename-refused')
    },
    endRename(sessionId: SessionId): void {
      dispatch({ type: 'rename-done', sessionId })
    },

    writeTerminal(sessionId: SessionId, data: string, owner: Page): void {
      dispatchTerminal({ type: 'write', sessionId, owner: owner.id, data })
    },
    /** Das Fenster baut das Terminal ab, auf Wunsch zur neuen ID `movedTo` (siehe `terminal.detach`). */
    detachTerminal(sessionId: SessionId, owner: Page, movedTo?: SessionId, connection?: string): void {
      if (connection !== undefined) {
        dispatch({ type: 'attach-cancel', sessionId, owner: owner.id, connection })
        if (attachedRuntime(sessionId)?.connection !== connection) return
      }
      dispatchTerminal({ type: 'detach', sessionId, owner: owner.id, ...(movedTo !== undefined && { movedTo }) })
    },
    /** Nach `/clear` (`clearedFrom`): Das `attach` der alten ID endet, bevor eines für `movedTo` startet (terminal/32). */
    clearedTerminal(sessionId: SessionId, movedTo: SessionId): void {
      dispatchTerminal({ type: 'cleared', sessionId, movedTo })
    },
    resizeTerminal(sessionId: SessionId, size: TerminalSize, owner: Page): void {
      dispatchTerminal({ type: 'resize', sessionId, owner: owner.id, size })
    },

    /** Nur das Fenster, das gefragt wurde, darf antworten. */
    terminalScreenReceived(requestId: number, screen: TerminalScreen, from: Page): void {
      screens.received(requestId, screen, from)
    },
    /**
     * Das `attach` der Session zum Umbenennen. Lesen und Tippen gelten nur diesem:
     * Ist es durch ein anderes ersetzt, geschieht nichts mehr.
     */
    terminalForRenaming(sessionId: SessionId): RenameTerminal | undefined {
      const attachment = attachedRuntime(sessionId)
      if (!attachment) return undefined
      const isCurrent = (): boolean => attachedRuntime(sessionId) === attachment
      return {
        screen: async () => (isCurrent() ? screens.ask(attachment.owner, sessionId, attachment.connection) : undefined),
        write(data) {
          if (!isCurrent()) return false
          attachment.pty.write(data)
          return true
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
    pendingTerminalExits(): Promise<void>[] {
      const lifecycle = state.terminals
      const endingStarts = Object.keys(lifecycle.starts).filter((pty) => lifecycle.starts[pty]!.ending)
      const endingShells = Object.keys(lifecycle.shells).filter((pty) => lifecycle.shells[pty]!.ending)
      return [...Object.keys(lifecycle.ending), ...endingStarts, ...endingShells].flatMap(
        (pty) => runtimes.get(Number(pty))?.settled ?? []
      )
    },

    /**
     * Öffnet das Start-Terminal `requestId` des Fensters; ein laufendes mit
     * derselben Nummer endet. `open` startet die PTY. Es endet mit dem Bereich des
     * Fensters. Das Ergebnis ist seine Nummer für `stopStartTerminal`.
     */
    openStartTerminal(owner: Page, requestId: number, size: TerminalSize, open: (size: TerminalSize) => RuntimeParts) {
      const effects = dispatchTerminal({ type: 'start', owner: owner.id, requestId, size }, (effect) =>
        trackPty(effect.pty, open(effect.size), dispatchTerminal)
      )
      endWithWindow(owner)
      return effects.find((effect): effect is Extract<LifecycleEffect, { kind: 'spawn' }> => effect.kind === 'spawn')!
        .pty
    },
    /** Nur das Fenster, das gestartet hat, tippt und ändert die Größe. */
    writeStartTerminal(owner: Page, requestId: number, data: string): void {
      dispatchTerminal({ type: 'start-write', owner: owner.id, requestId, data })
    },
    resizeStartTerminal(owner: Page, requestId: number, size: TerminalSize): void {
      dispatchTerminal({ type: 'start-resize', owner: owner.id, requestId, size })
    },
    /** Das Fenster verlässt die Bestätigung: Claude Code hört auf, ohne Session. */
    closeStartTerminal(owner: Page, requestId: number): void {
      dispatchTerminal({ type: 'start-close', owner: owner.id, requestId })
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
      owner: Page,
      shellId: string,
      size: TerminalSize,
      { command, cwd, connection }: { command: ShellCommand; cwd: string; connection?: string }
    ): { shell: string; folder: string } {
      dispatchTerminal(
        { type: 'shell-open', owner: owner.id, shellId, size, ...(connection !== undefined && { connection }) },
        (effect) => {
          const pty = ptyParts.pty.spawn({
            file: command.file,
            args: command.args,
            cwd,
            env: ptyEnvironment(command.env),
            cols: effect.size.cols,
            rows: effect.size.rows,
            tree: 'session'
          })
          const flow = outputFlow(pty)
          const replay = shellReplay(effect.size.rows)
          const send = (data: string): void => {
            replay.push(data)
            publishShellData(runtimes.get(effect.pty), 'live', data)
          }
          return trackPty(
            effect.pty,
            {
              pty,
              owner,
              connection,
              log: ptyParts.log,
              filter: startFilter(null, send),
              cursor: { push: send, end() {} },
              shellId,
              flow,
              replay,
              shellInfo: { shell: command.name, folder: cwd }
            },
            dispatchTerminal
          )
        }
      )
      endWithWindow(owner)
      // Eine schon offene behält, womit und wo sie startete.
      const kept = keptShells(owner).find((one) => one.shellId === shellId)
      return kept ? { shell: kept.shell, folder: kept.folder } : { shell: command.name, folder: cwd }
    },
    shellsOf: keptShells,
    /**
     * Merkt sich die Nummer gleicher Titel, die das Fenster seiner Shell gab
     * (Entscheidung 19); `shellsOf` gibt sie nach dem Neuladen zurück. Nur das
     * Fenster, das sie geöffnet hat; eine unbekannte oder endende Shell bleibt ohne.
     */
    numberShell(owner: Page, shellId: string, number: number): void {
      const info = openShellInfo(state.terminals.shells, runtimes, owner, shellId)
      if (info) info.number = number
    },
    renameShell(owner: Page, shellId: string, name: string): void {
      const info = openShellInfo(state.terminals.shells, runtimes, owner, shellId)
      if (info) info.name = name
    },
    /** Das Fenster braucht die beendete Shell nicht mehr; nach dem Neuladen kommt sie nicht wieder. */
    forgetShell(owner: Page, shellId: string): void {
      dispatchTerminal({ type: 'shell-forget', owner: owner.id, shellId })
    },
    /**
     * Das Fenster schließt seine Shell (terminal/43): Eine offene endet wie beim
     * Schließen des Fensters, mit allem, was an ihrem Terminal hängt (Zusage am
     * PTY-Port, `tree: 'session'`, ADR 0018); ihr Ende meldet niemandem etwas. Eine beendete fällt heraus.
     */
    closeShell(owner: Page, shellId: string): void {
      dispatchTerminal({ type: 'shell-close', owner: owner.id, shellId })
    },
    /** Nur das Fenster, das sie geöffnet hat, tippt und ändert die Größe. */
    writeShell(owner: Page, shellId: string, data: string, connection?: string): void {
      dispatchTerminal({
        type: 'shell-write',
        owner: owner.id,
        shellId,
        data,
        ...(connection !== undefined && { connection })
      })
    },
    resizeShell(owner: Page, shellId: string, size: TerminalSize, connection?: string): void {
      dispatchTerminal({
        type: 'shell-resize',
        owner: owner.id,
        shellId,
        size,
        ...(connection !== undefined && { connection })
      })
    },
    /** Das Fenster hat `chars` Zeichen der Ausgabe verarbeitet. */
    ackShell(owner: Page, shellId: string, chars: number, connection?: string): void {
      dispatchTerminal({
        type: 'shell-ack',
        owner: owner.id,
        shellId,
        chars,
        ...(connection !== undefined && { connection })
      })
    },
    /**
     * Ob in den offenen Shells gerade ein Programm läuft (terminal/49), nur auf
     * Anfrage, nie laufend; alle zugleich. Ohne `owner` die Shells aller Fenster
     * (Beenden der App, terminal/44), mit `shellId` nur diese. Endende und
     * beendete Shells (terminal/48) fehlen. Was sich nicht feststellen lässt, gilt als laufend,
     * mit `limitMs` auch, was bis dahin nicht feststeht (Rückfragen, terminal/44).
     */
    shellPrograms(which: ShellQuery = {}): Promise<ShellProgramOf[]> {
      return shellProgramsOf(state.terminals.shells, runtimes, which)
    }
  }
}
