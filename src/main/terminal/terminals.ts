/**
 * Baustein „Terminal“: je offener Session ein `claude attach` in einer eigenen
 * PTY. Jede Session ist in der ganzen App höchstens einmal offen. Die Sessions
 * selbst laufen weiter, wenn die App einen `attach`-Prozess beendet. Dazu die
 * Start-Terminals (`claude --bg` im Fenster, `start-terminal.ts`), die Shells
 * (Terminals ohne Claude, terminal/42) und der Zugang zu einer Session: Start, Fortsetzen, Beenden, Umbenennen und Anhängen.
 *
 * Was wann geschieht, entscheiden reine Funktionen: `nextAccess` in
 * `shared/sessions/session-access.ts` (wer darf anhängen, wer wartet worauf,
 * sessions/48) mit `next` aus `shared/terminal/terminal-lifecycle.ts` darin
 * (Besitz, Größe vor dem Start, gestuftes Beenden, Fristen). Hier stehen nur
 * die Wirkungen: PTYs, Zeitgeber, Meldungen an Fenster und die Schritte, die
 * Ein- und Ausgabe brauchen, für alle an dieser einen Stelle (technik/129,
 * terminal/29). Der Zustand lebt im Objekt aus `createTerminals`, das der
 * Zusammenbau einmal anlegt.
 */
import { Failed } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import type { PathPlatform } from '../../shared/path-containment'
import {
  isChanging,
  isResuming,
  nextAccess,
  noAccess,
  resumingOwner,
  type AccessEffect,
  type AccessEvent
} from '../../shared/sessions/session-access'
import { outputFlow, type OutputFlow } from '../../shared/terminal/output-flow'
import { shellProgram, type ShellProgram } from '../../shared/terminal/shell-program'
import { startFilter, steadyCursor, type OutputBatcher, type OutputFilter } from '../../shared/terminal/terminal-output'
import {
  endingOf,
  LOST_AFTER_MS,
  type LifecycleEffect,
  type LifecycleEvent,
  type LifecycleTimer
} from '../../shared/terminal/terminal-lifecycle'
import { terminal } from '../../shared/contract/terminal'
import { shell } from '../../shared/contract/shell'
import { publish } from '../page/publish'
import type { Page } from '../ports/page'
import type { PtyExit, ShellKept, TerminalScreen, TerminalScreenRequest, TerminalSize } from '../../shared/terminal'
import { attachCommand, type AttachId } from '../adapters/claude-cli'
import type { HostPlatform, ShellCommand } from '../ports/host-platform'
import type { Logger } from '../ports/logger'
import type { PtyHandle, PtyPort } from '../ports/pty'
import { namedTimers, ptyEnvironment } from './terminal-pty'
import type { RenameTerminal } from '../rename'
import type { Disposable } from '../ports/disposable'
import { WindowPart, type ScopeOf } from '../page/window-scope'
import { terminalTimings, type TerminalTimings } from './terminal-timings'
import { shellReplay, type ShellReplay } from './shell-replay'

/** Was zu einer PTY gehört, solange der Lebenszyklus sie kennt. */
interface Runtime {
  pty: PtyHandle
  /** Das Fenster, das dieses Terminal zeigt. Verglichen wird seine `id`. */
  owner: Page
  /** Nur beim Anhängen: Die Aufzeichnung misst `claude attach`. */
  timings?: TerminalTimings
  /** Ohne die Startdateien der Shell (terminal/26), dann durch `cursor`. */
  filter: OutputFilter
  cursor: OutputBatcher
  timers: ReturnType<typeof namedTimers<LifecycleTimer>>
  /** Erfüllt sich, sobald niemand mehr auf das Ende warten muss. */
  settled: Promise<void>
  settle(): void
  /** Das Protokoll, das das Terminal bekam. */
  log: Pick<Logger, 'info'>
  /** Nur beim Start-Terminal: sein Ende, ohne `exit`, wenn die App den Prozess verloren gab. */
  ended?(exit?: PtyExit): void
  /** Nur bei einer Shell: ihre Nummer im Fenster, für Ausgabe und Ende. */
  shellId?: string
  /** Nur bei einer Shell: die Flusskontrolle ihrer Ausgabe (`output-flow.ts`). */
  flow?: OutputFlow
  /** Nur bei einer Shell: ihre letzte Ausgabe fürs Neuladen des Fensters (terminal/48). */
  replay?: ShellReplay
  /** Nur bei einer Shell: welche es ist und wo sie startete, für die neue Seite nach dem Neuladen. */
  shellInfo?: { shell: string; folder: string }
}

/** Was ein Terminal mitbringt; Zeitgeber, das Warten aufs Ende und die Ereignisse der PTY kommen in `track` dazu. */
type RuntimeParts = Omit<Runtime, 'timers' | 'settled' | 'settle'>

/** Startet die PTY zur Wirkung `spawn`. */
type Spawn = (effect: Extract<LifecycleEffect, { kind: 'spawn' }>) => Runtime

type Performers = {
  [K in AccessEffect['kind']]: (effect: Extract<AccessEffect, { kind: K }>, spawn?: Spawn) => void
}

/** Die Session, wie `claude attach` sie startet. */
interface AttachTarget {
  id: string
  attachId: AttachId
  cwd: string
}

/**
 * Was das Anhängen an Ein- und Ausgabe braucht; kommt von der Route. Die
 * Reihenfolge der Stufen und das Warten dazwischen entscheidet `nextAccess`.
 */
interface AttachSteps {
  /** Die Umgebung des Fensters, wenn bekannt: Nur Starts, deren Session dazu gehören kann, halten auf. */
  environment?: string | undefined
  /** Die kurze ID, wenn kein eigener Start oder kein eigenes Fortsetzen sie schon nennt. */
  lookUp(): Promise<AttachId | undefined>
  /**
   * Prüft vor dem Anhängen. `false`: ohne Fehler nicht anhängen; ein Fehler
   * wird das Ergebnis. `own`: Das Fenster hat die Session selbst gestartet oder fortgesetzt.
   */
  check(found: { attachId?: AttachId | undefined; own: boolean }): Promise<AttachTarget | false>
}

/** Die Schritte eines Anhängens, ausgelöst durch die Wirkungen des Zugangs. */
type AttemptRun = {
  [K in 'look-up' | 'check' | 'ready' | 'denied']: (effect: Extract<AccessEffect, { kind: K }>) => void
}

/** Ein Fortsetzen, bis sein Ergebnis da ist. */
interface ResumeRun {
  id: number
  result: Promise<{ attachId?: AttachId | undefined }>
  run(): void
}

/** Was die Terminals von außen brauchen. Kommt aus dem Zusammenbau (app/compose.ts). */
interface TerminalParts {
  platform: Pick<HostPlatform, 'claudeTerminal'>
  pty: PtyPort
  log: Pick<Logger, 'info'>
  /** Der Bereich eines Fensters: Was es hält, endet mit ihm (`page/window-scope.ts`). */
  scopeOf: ScopeOf
}

/** So lange darf ein Fenster brauchen, um zu sagen, was ein Terminal zeigt. */
const SCREEN_TIMEOUT_MS = 1_000

interface ScreenRequest {
  owner: Page
  answer(screen: TerminalScreen): void
}

/** Ob in einer offenen Shell gerade ein Programm läuft, mit ihrem Fenster (terminal/49). */
interface ShellProgramOf {
  owner: Page
  shellId: string
  program: ShellProgram
}

/**
 * Die Prozesse unter einer Shell, höchstens `limitMs` lang abgewartet (terminal/44). Bleibt die
 * Antwort aus, `undefined`: Das gilt wie jedes Nicht-Wissen als laufendes Programm.
 */
function processesWithin(pty: PtyHandle, limitMs: number | undefined): ReturnType<PtyHandle['processes']> {
  if (limitMs === undefined) return pty.processes()
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<undefined>((resolve) => (timer = setTimeout(resolve, limitMs, undefined)))
  return Promise.race([pty.processes(), late]).finally(() => clearTimeout(timer))
}

export type Terminals = ReturnType<typeof createTerminals>

/** Die Terminals und der Zugang zu den Sessions eines Prozesses. */
export function createTerminals({ platform, pty: ptyPort, log, scopeOf }: TerminalParts) {
  /** Der Zugang zu allen Sessions, mit dem Lebenszyklus der Terminals darin. */
  let state = noAccess
  /** Die PTYs, die der Lebenszyklus kennt, nach ihrer Nummer. */
  const runtimes = new Map<number, Runtime>()
  /** Was ein Fenster hält, endet mit seinem Bereich. */
  const windows = new WindowPart<Disposable>()
  let changed: (exitedId?: string) => void = () => {}
  /** Nummern für Starts, Fortsetzen und Anhängen. */
  let lastId = 0
  const attempts = new Map<number, AttemptRun>()
  /** Das laufende Fortsetzen je Session; ein Doppelklick bekommt sein Ergebnis. */
  const resumes = new Map<string, ResumeRun>()
  /** Das laufende Beenden je Session. */
  const stops = new Map<string, Promise<boolean>>()
  /** Die offenen Fragen nach einem Bildschirm, nach ihrer Nummer. */
  const screenRequests = new Map<number, ScreenRequest>()

  const runtime = (pty: number): Runtime | undefined => runtimes.get(pty)

  const perform: Performers = {
    spawn(effect, spawn) {
      if (spawn) runtimes.set(effect.pty, spawn(effect))
    },
    write: ({ pty, data }) => runtime(pty)?.pty.write(data),
    resize({ pty, size }) {
      const own = runtime(pty)
      own?.timings?.resized()
      own?.replay?.resize(size.rows)
      own?.pty.resize(size.cols, size.rows)
    },
    kill({ pty, mode }) {
      const own = runtime(pty)
      own?.timings?.killing()
      own?.pty.kill(mode)
    },
    'set-timer': ({ pty, timer, ms }) => runtime(pty)?.timers.set(timer, ms),
    'clear-timer': ({ pty, timer }) => runtime(pty)?.timers.clear(timer),
    show: ({ pty, data }) => runtime(pty)?.filter.receive(data),
    'show-held': ({ pty }) => runtime(pty)?.filter.release(),
    'end-output': ({ pty }) => runtime(pty)?.cursor.end(),
    'report-exit'({ pty, sessionId, exit, stopping }) {
      const owner = runtime(pty)?.owner
      if (owner) publish(owner, terminal.exit, { sessionId, exit, ...(stopping && { stopping }) })
    },
    changed: ({ exitedId }) => changed(exitedId),
    refused() {},
    settled: ({ pty }) => runtime(pty)?.settle(),
    lost: ({ pty }) => runtime(pty)?.log.info('Terminal verloren', { afterForceMs: LOST_AFTER_MS }),
    'start-ended': ({ pty, exit }) => runtime(pty)?.ended?.(exit),
    'shell-exit'({ pty, exit }) {
      const own = runtime(pty)
      if (own?.shellId !== undefined) publish(own.owner, shell.exit, { shellId: own.shellId, exit })
    },
    'shell-acked': ({ pty, chars }) => runtime(pty)?.flow?.acked(chars),
    'shell-reopened': ({ pty }) => runtime(pty)?.flow?.reset(),
    'shell-hold': ({ pty, data }) => runtime(pty)?.replay?.push(data),
    'shell-away': ({ pty }) => runtime(pty)?.flow?.reset(),
    'shell-replay'({ pty }) {
      const own = runtime(pty)
      if (own?.shellId === undefined || !own.replay) return
      // Über denselben Weg wie jede Ausgabe: Das Fenster bestätigt auch den Puffer.
      own.flow?.reset()
      const data = own.replay.text()
      if (!data) return
      own.flow?.sent(data.length)
      publish(own.owner, shell.data, { shellId: own.shellId, data })
    },
    'look-up': (effect) => attempts.get(effect.attempt)?.['look-up'](effect),
    check: (effect) => attempts.get(effect.attempt)?.check(effect),
    ready: (effect) => attempts.get(effect.attempt)?.ready(effect),
    denied: (effect) => attempts.get(effect.attempt)?.denied(effect),
    'resume-run': ({ sessionId }) => resumes.get(sessionId)?.run(),
    // Diese liest, wer das Ereignis schickte.
    'resume-joined'() {},
    'resume-refused'() {},
    'stop-run'() {},
    'stop-joined'() {},
    'rename-refused'() {}
  }

  /** Gilt das Ereignis und führt aus, was daraus folgt. Danach vergessene PTYs fallen heraus. */
  function dispatch(event: AccessEvent, spawn?: Spawn): readonly AccessEffect[] {
    const step = nextAccess(state, event)
    state = step.state
    for (const effect of step.effects)
      (perform[effect.kind] as (effect: AccessEffect, spawn?: Spawn) => void)(effect, spawn)
    for (const pty of runtimes.keys()) {
      if (!isKnown(pty)) runtimes.delete(pty)
    }
    return step.effects
  }

  const dispatchTerminal = (event: LifecycleEvent, spawn?: Spawn): readonly AccessEffect[] =>
    dispatch({ type: 'terminal', event }, spawn)

  function isKnown(pty: number): boolean {
    const lifecycle = state.terminals
    return (
      pty in lifecycle.ending ||
      pty in lifecycle.starts ||
      pty in lifecycle.shells ||
      Object.values(lifecycle.attached).some((open) => open.pty === pty)
    )
  }

  /** Hängt die PTY an den Lebenszyklus: Ihre Ereignisse und Zeitgeber gehen an `dispatch`. */
  function track(id: number, parts: RuntimeParts): Runtime {
    const { pty, timings } = parts
    let settle!: () => void
    const settled = new Promise<void>((resolve) => (settle = resolve))
    const timers = namedTimers<LifecycleTimer>((timer) => dispatchTerminal({ type: 'timeout', pty: id, timer }))
    pty.onData((data) => {
      timings?.output(data)
      dispatchTerminal({ type: 'output', pty: id, data })
    })
    pty.onExit((exit) => {
      timings?.exited()
      dispatchTerminal({ type: 'exit', pty: id, exit })
    })
    void pty.started.then(() => dispatchTerminal({ type: 'started', pty: id }))
    return { ...parts, timers, settled, settle }
  }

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
  function attachedRuntime(sessionId: string): Runtime | undefined {
    const open = state.terminals.attached[sessionId]
    return open && runtimes.get(open.pty)
  }

  const isAttached = (sessionId: string): boolean => sessionId in state.terminals.attached

  /** Wartet, bis ein getrenntes `attach` der Session zu Ende ist (oder die App nicht länger wartet). */
  async function terminalsEnded(sessionId: string): Promise<void> {
    await Promise.all(endingOf(state.terminals, sessionId).map((pty) => runtimes.get(pty)?.settled))
  }

  function openPty(
    session: AttachTarget,
    { pty: id, size }: { pty: number; size: TerminalSize },
    owner: Page
  ): Runtime {
    const command = attachCommand(platform, session.attachId)
    const pty = ptyPort.spawn({
      file: command.file,
      args: command.args,
      cwd: session.cwd,
      env: ptyEnvironment(command.env),
      cols: size.cols,
      rows: size.rows
    })
    const cursor = steadyCursor((data) => {
      publish(owner, terminal.data, { sessionId: session.id, data })
    })
    // Hinter dem Filter: Die Login-Shell vor der Startmarke zählt nicht (terminal/26).
    return track(id, {
      pty,
      owner,
      timings: terminalTimings(pty.started),
      filter: startFilter(command.startMarker, (data) => cursor.push(data)),
      cursor,
      log
    })
  }

  /**
   * Startet `claude attach <attachId>` für die Session. Hat dieses Fenster sie
   * schon offen, passiert nichts. Hat ein anderes sie offen, ebenso, aber das
   * Ergebnis ist `false`.
   */
  function attachTerminal(session: AttachTarget, size: TerminalSize, owner: Page): boolean {
    const effects = dispatchTerminal({ type: 'attach', sessionId: session.id, owner: owner.id, size }, (effect) =>
      openPty(session, effect, owner)
    )
    const refused = effects.find((effect) => effect.kind === 'refused')
    // Neben einem endenden `claude attach` läuft kein neues: `attachSession` wartet vorher darauf.
    if (refused?.reason === 'ending') throw new Failed('busy', messages().failures.stop.detachIncomplete)
    if (!refused) endWithWindow(owner)
    return !refused
  }

  /**
   * Hängt die Session für `asking` an, wenn der Zugang es erlaubt (`nextAccess`).
   * `false`: Ein anderes Fenster hat sie reserviert, fortgesetzt oder offen,
   * oder die Seite lud beim Warten neu.
   */
  function attachSession(sessionId: string, size: TerminalSize, asking: Page, steps: AttachSteps): Promise<boolean> {
    const attempt = ++lastId
    // Der Seitenaufruf, der fragt, vor allem Warten: Lädt die Seite neu, ist er zu Ende (terminal/23).
    const scope = scopeOf(asking)
    return new Promise((resolve, reject) => {
      let target: AttachTarget | undefined
      const finish = (outcome: () => void): void => {
        attempts.delete(attempt)
        dispatch({ type: 'attach-end', attempt })
        outcome()
      }
      const fail = (error: unknown): void => finish(() => reject(error))
      attempts.set(attempt, {
        'look-up': ({ attachId }) =>
          void (attachId ? Promise.resolve(attachId as AttachId) : steps.lookUp()).then(
            (found) => dispatch({ type: 'looked-up', attempt, ...(found && { attachId: found }) }),
            fail
          ),
        check: ({ attachId, own }) =>
          void steps.check({ attachId: attachId as AttachId | undefined, own }).then((checked) => {
            if (!checked) return finish(() => resolve(false))
            target = checked
            dispatch({ type: 'checked', attempt })
          }, fail),
        // Nach dem laufenden Schritt: Hier beginnt die PTY, das Ereignis kann noch Wirkungen haben.
        ready: () =>
          void Promise.resolve().then(() => {
            if (state.attaching[attempt]?.gone) return finish(() => resolve(false))
            try {
              const attached = attachTerminal(target!, size, asking)
              finish(() => resolve(attached))
            } catch (error) {
              fail(error)
            }
          }),
        denied: () => finish(() => resolve(false))
      })
      dispatch({
        type: 'attach-begin',
        attempt,
        sessionId,
        owner: asking.id,
        ...(steps.environment !== undefined && { environment: steps.environment })
      })
      // Nach dem Eintrag: Ist der Bereich schon zu Ende, gilt das sofort auch für dieses Anhängen.
      endWithWindow(asking, scope)
    })
  }

  /**
   * Ein Start einer neuen Session beginnt. Das Ergebnis beendet ihn; mit
   * `session` ist die neue Session dem Fenster reserviert, bis es sie anhängt.
   */
  function beginStart(
    owner: Page,
    environment: string,
    pathPlatform: PathPlatform
  ): (session?: { id: string; attachId: AttachId }) => void {
    const start = ++lastId
    dispatch({ type: 'start-begin', start, owner: owner.id, environment, platform: pathPlatform })
    return (session) => {
      const keep = session && !owner.isDestroyed()
      dispatch({ type: 'start-done', start, ...(keep && { session }) })
      if (keep) endWithWindow(owner)
    }
  }

  /**
   * Setzt die Session fort, wenn der Zugang es erlaubt: `run` läuft, sobald
   * kein `attach` der Session mehr endet. `elsewhere`: Ein anderes Fenster setzt
   * sie fort. `attached`: Sie ist in der App offen. Ein zweiter Aufruf desselben
   * Fensters bekommt das laufende Ergebnis.
   */
  function beginResume(
    sessionId: string,
    owner: Page,
    run: () => Promise<{ attachId?: AttachId | undefined }>
  ): Promise<{ attachId?: AttachId | undefined }> | 'elsewhere' | 'attached' {
    const id = ++lastId
    const previous = resumes.get(sessionId)
    let started!: () => void
    const result = new Promise<{ attachId?: AttachId | undefined }>((resolve) => {
      started = () => resolve(run())
    })
    const done = (keep: boolean, attachId?: AttachId): void => {
      if (resumes.get(sessionId)?.id === id) resumes.delete(sessionId)
      dispatch({ type: 'resume-done', resume: id, sessionId, keep, ...(attachId && { attachId }) })
    }
    const settled = result.then(
      (found) => {
        done(!owner.isDestroyed(), found.attachId)
        return found
      },
      (error: unknown) => {
        done(false)
        throw error
      }
    )
    resumes.set(sessionId, { id, result: settled, run: started })
    const effects = dispatch({ type: 'resume-begin', resume: id, sessionId, owner: owner.id })
    for (const effect of effects) {
      if (effect.kind === 'resume-refused' || effect.kind === 'resume-joined') {
        if (previous) resumes.set(sessionId, previous)
        else resumes.delete(sessionId)
        // Nie gestartet: `settled` bleibt offen, niemand wartet darauf.
        if (effect.kind === 'resume-joined') return previous!.result
        return effect.reason
      }
    }
    endWithWindow(owner)
    return settled
  }

  /**
   * Beendet die Session mit `run`. Der Eintrag entsteht ohne Warten: So kommt
   * kein Anhängen dazwischen. Läuft schon ein Beenden, gilt dessen Ergebnis.
   */
  function stopSession(sessionId: string, run: () => Promise<boolean>): Promise<boolean> {
    const effects = dispatch({ type: 'stop-begin', sessionId })
    if (effects.some((effect) => effect.kind === 'stop-joined')) return stops.get(sessionId)!
    const result = Promise.resolve()
      .then(run)
      .finally(() => {
        stops.delete(sessionId)
        dispatch({ type: 'stop-done', sessionId })
      })
    stops.set(sessionId, result)
    return result
  }

  /** Den Bildschirm kennt nur das Fenster: Dort läuft xterm.js. */
  function askScreen(owner: Page, sessionId: string): Promise<TerminalScreen | undefined> {
    if (owner.isDestroyed()) return Promise.resolve(undefined)
    const requestId = ++lastId
    return new Promise((resolve) => {
      const done = (screen?: TerminalScreen): void => {
        clearTimeout(timer)
        screenRequests.delete(requestId)
        resolve(screen)
      }
      const timer = setTimeout(done, SCREEN_TIMEOUT_MS)
      screenRequests.set(requestId, { owner, answer: done })
      const request: TerminalScreenRequest = { requestId, sessionId }
      publish(owner, terminal.readScreen, request)
    })
  }

  /**
   * Die Shells des Fensters, die die neue Seite nach dem Neuladen wieder öffnen
   * kann (terminal/48), in der Reihenfolge ihrer Erstellung: offene und
   * beendete, keine endende.
   */
  function keptShells(owner: Page): ShellKept[] {
    const shells = state.terminals.shells
    return Object.keys(shells)
      .map(Number)
      .sort((a, b) => a - b)
      .flatMap((pty) => {
        const entry = shells[pty]!
        const info = runtimes.get(pty)?.shellInfo
        if (entry.owner !== owner.id || entry.ending || !info) return []
        return [{ shellId: entry.shellId, ...info, ended: entry.exited !== undefined }]
      })
  }

  return {
    attachTerminal,
    attachSession,
    beginStart,
    beginResume,
    stopSession,

    /**
     * `listener` hört, wenn eine Session in der App auf- oder zugeht. Hat sich ihr
     * `attach` von selbst beendet, bekommt er ihre ID. Der Abbau nimmt ihn wieder ab.
     */
    onAttachmentsChanged(listener: (exitedId?: string) => void): Disposable {
      changed = listener
      return {
        dispose() {
          if (changed === listener) changed = () => {}
        }
      }
    },

    isAttached,
    /** Auch ein schon getrenntes `attach` kann noch im Anlaufen sein. */
    hasTerminalWork: (sessionId: string): boolean =>
      isAttached(sessionId) || endingOf(state.terminals, sessionId).length > 0,
    /** Das Fenster, in dem die Session offen ist. */
    terminalOwner: (sessionId: string): Page | undefined => attachedRuntime(sessionId)?.owner,
    /** Die Session wird gerade fortgesetzt, oder ihr Fenster hängt sie gleich an. */
    isResuming: (sessionId: string): boolean => isResuming(state, sessionId),
    /** Das Fenster (seine `id`), das die Session fortsetzt und noch nicht angehängt hat. */
    resumingWindow: (sessionId: string): number | undefined => resumingOwner(state, sessionId),
    /** Die App setzt die Session gerade fort oder beendet sie. */
    isChanging: (sessionId: string): boolean => isChanging(state, sessionId),
    isStopping: (sessionId: string): boolean => sessionId in state.stopping,
    /** Ob gerade irgendeine Session beendet wird; dann wartet das Beenden der App darauf (app-rahmen/37). */
    anyStopping: (): boolean => Object.keys(state.stopping).length > 0,
    /** Wartet auf jedes laufende Beenden. `false`: Mindestens eines ist gescheitert. */
    async stopsSucceeded(): Promise<boolean> {
      const results = await Promise.allSettled(stops.values())
      return results.every(({ status }) => status === 'fulfilled')
    },
    /** `false`: Die Session wird schon umbenannt. Dann bleibt es beim laufenden. */
    beginRename(sessionId: string): boolean {
      return !dispatch({ type: 'rename-begin', sessionId }).some((effect) => effect.kind === 'rename-refused')
    },
    endRename(sessionId: string): void {
      dispatch({ type: 'rename-done', sessionId })
    },

    writeTerminal(sessionId: string, data: string, owner: Page): void {
      dispatchTerminal({ type: 'write', sessionId, owner: owner.id, data })
    },
    /** Das Fenster baut das Terminal ab, auf Wunsch zur neuen ID `movedTo` (siehe `terminal.detach`). */
    detachTerminal(sessionId: string, owner: Page, movedTo?: string): void {
      dispatchTerminal({ type: 'detach', sessionId, owner: owner.id, ...(movedTo !== undefined && { movedTo }) })
    },
    resizeTerminal(sessionId: string, size: TerminalSize, owner: Page): void {
      dispatchTerminal({ type: 'resize', sessionId, owner: owner.id, size })
    },

    /** Nur das Fenster, das gefragt wurde, darf antworten. */
    terminalScreenReceived(requestId: number, screen: TerminalScreen, from: Page): void {
      const request = screenRequests.get(requestId)
      if (request?.owner.id === from.id) request.answer(screen)
    },
    /**
     * Das `attach` der Session zum Umbenennen. Lesen und Tippen gelten nur diesem:
     * Ist es durch ein anderes ersetzt, geschieht nichts mehr.
     */
    terminalForRenaming(sessionId: string): RenameTerminal | undefined {
      const attachment = attachedRuntime(sessionId)
      if (!attachment) return undefined
      const isCurrent = (): boolean => attachedRuntime(sessionId) === attachment
      return {
        screen: async () => (isCurrent() ? askScreen(attachment.owner, sessionId) : undefined),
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
     */
    async closeTerminal(sessionId: string): Promise<void> {
      dispatchTerminal({ type: 'close', sessionId })
      await terminalsEnded(sessionId)
      if (endingOf(state.terminals, sessionId).length) {
        throw new Failed('busy', messages().failures.stop.detachIncomplete)
      }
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
        track(effect.pty, open(effect.size))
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
      { command, cwd }: { command: ShellCommand; cwd: string }
    ): { shell: string; folder: string } {
      dispatchTerminal({ type: 'shell-open', owner: owner.id, shellId, size }, (effect) => {
        const pty = ptyPort.spawn({
          file: command.file,
          args: command.args,
          cwd,
          env: ptyEnvironment(command.env),
          cols: effect.size.cols,
          rows: effect.size.rows
        })
        const flow = outputFlow(pty)
        const replay = shellReplay(effect.size.rows)
        const send = (data: string): void => {
          replay.push(data)
          flow.sent(data.length)
          publish(owner, shell.data, { shellId, data })
        }
        return track(effect.pty, {
          pty,
          owner,
          log,
          filter: startFilter(null, send),
          cursor: { push: send, end() {} },
          shellId,
          flow,
          replay,
          shellInfo: { shell: command.name, folder: cwd }
        })
      })
      endWithWindow(owner)
      // Eine schon offene behält, womit und wo sie startete.
      const kept = keptShells(owner).find((one) => one.shellId === shellId)
      return kept ? { shell: kept.shell, folder: kept.folder } : { shell: command.name, folder: cwd }
    },
    shellsOf: keptShells,
    /** Das Fenster braucht die beendete Shell nicht mehr; nach dem Neuladen kommt sie nicht wieder. */
    forgetShell(owner: Page, shellId: string): void {
      dispatchTerminal({ type: 'shell-forget', owner: owner.id, shellId })
    },
    /** Nur das Fenster, das sie geöffnet hat, tippt und ändert die Größe. */
    /**
     * Das Fenster schließt seine Shell (terminal/43): Eine offene endet wie beim
     * Schließen des Fensters, mit ihrem ganzen Prozessbaum (Zusage am PTY-Port,
     * ADR 0018); ihr Ende meldet niemandem etwas. Eine beendete fällt heraus.
     */
    closeShell(owner: Page, shellId: string): void {
      dispatchTerminal({ type: 'shell-close', owner: owner.id, shellId })
    },
    writeShell(owner: Page, shellId: string, data: string): void {
      dispatchTerminal({ type: 'shell-write', owner: owner.id, shellId, data })
    },
    resizeShell(owner: Page, shellId: string, size: TerminalSize): void {
      dispatchTerminal({ type: 'shell-resize', owner: owner.id, shellId, size })
    },
    /** Das Fenster hat `chars` Zeichen der Ausgabe verarbeitet. */
    ackShell(owner: Page, shellId: string, chars: number): void {
      dispatchTerminal({ type: 'shell-ack', owner: owner.id, shellId, chars })
    },
    /**
     * Ob in den offenen Shells gerade ein Programm läuft (terminal/49), nur auf
     * Anfrage, nie laufend; alle zugleich. Ohne `owner` die Shells aller Fenster
     * (Beenden der App, terminal/44), mit `shellId` nur diese. Endende und
     * beendete Shells (terminal/48) fehlen. Was sich nicht feststellen lässt, gilt als laufend,
     * mit `limitMs` auch, was bis dahin nicht feststeht (Rückfragen, terminal/44).
     */
    shellPrograms(which: { owner?: Page; shellId?: string; limitMs?: number } = {}): Promise<ShellProgramOf[]> {
      const open = Object.entries(state.terminals.shells).filter(
        ([, { owner, shellId, ending, exited }]) =>
          !ending &&
          !exited &&
          (which.owner === undefined || owner === which.owner.id) &&
          (which.shellId === undefined || shellId === which.shellId)
      )
      return Promise.all(
        open.flatMap(([pty, { shellId }]) => {
          const own = runtime(Number(pty))
          if (!own) return []
          return processesWithin(own.pty, which.limitMs).then((below) => ({
            owner: own.owner,
            shellId,
            program: shellProgram(below)
          }))
        })
      )
    }
  }
}
