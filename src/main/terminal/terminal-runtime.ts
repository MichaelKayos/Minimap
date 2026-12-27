/**
 * Die PTYs der Terminals: was zu einer PTY gehört, solange der Lebenszyklus
 * sie kennt, wie ihre Ereignisse und Zeitgeber zum Lebenszyklus kommen und wie
 * seine Wirkungen sie erreichen (Schreiben, Größe, Beenden, Ausgabe, Ende).
 * Ausgeführt werden die Wirkungen nur von `dispatch` in `terminals.ts`
 * (architecture/70, terminal/29); hier steht, was eine einzelne Wirkung tut.
 */
import { outputFlow, type OutputFlow } from '../../shared/terminal/output-flow'
import { startFilter, steadyCursor, type OutputBatcher, type OutputFilter } from '../../shared/terminal/terminal-output'
import {
  LOST_AFTER_MS,
  type Lifecycle,
  type LifecycleEffect,
  type LifecycleEvent,
  type LifecycleTimer
} from '../../shared/terminal/terminal-lifecycle'
import { terminal } from '../../shared/contract/terminal'
import type { PtyExit, TerminalData, TerminalKind, TerminalSize } from '../../shared/terminal'
import { publish } from '../page/publish'
import type { WindowConnection } from '../ports/connection'
import type { PreparedCall } from '../ports/agent-cli'
import type { AttachId, TerminalCommand } from '../ports/claude-cli'
import type { ShellCommand } from '../ports/host-platform'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import type { PtyHandle, PtyPort, TerminalRun } from '../ports/pty'
import { namedTimers, ptyEnvironment } from './terminal-pty'
import { terminalTimings, type TerminalTimings } from './terminal-timings'
import { terminalReplay, type TerminalReplay } from './terminal-replay'
import { observeTerminal, type TerminalObserver } from './terminal-observer'
import type { SessionId, TerminalId } from '../../shared/brands'
import { terminalIdOf } from './terminal-ids'

/** Was zu einer PTY gehört, solange der Lebenszyklus sie kennt. */
export interface Runtime {
  pty: PtyHandle
  /** Die Kennung, unter der das Fenster das Terminal anspricht (terminal/77), aus der Nummer der PTY. */
  terminalId: TerminalId
  /** Die Art des Terminals (ADR 0026 Q37). */
  kind: TerminalKind
  /** Das Fenster, das dieses Terminal zeigt. Verglichen wird seine `id`. */
  owner: WindowConnection
  /** Die Verbindung des Renderers, der dieses Attach oder diese Shell geöffnet hat. */
  connection?: string | undefined
  /** Nur beim Anhängen: Die Aufzeichnung misst `claude attach`. */
  timings?: TerminalTimings
  /** Claude läuft direkt als Wurzel der PTY, ohne Shell-Wrapper. */
  directWriter?: boolean
  /**
   * Nur bei einem direkten Terminal (Codex, Gemini): wo es startete und was das
   * Anhängen erlaubte, für die neue Seite nach dem Neuladen (terminal/73).
   */
  direct?: Pick<AttachTarget, 'id' | 'cwd' | 'permission' | 'instanceId'>
  /** Ohne die Startdateien der Shell (terminal/26), dann durch `cursor`. */
  filter: OutputFilter
  cursor: OutputBatcher
  timers: ReturnType<typeof namedTimers<LifecycleTimer>>
  /** Erfüllt sich, sobald niemand mehr auf das Ende warten muss. */
  settled: Promise<void>
  settle(): void
  lost(): void
  endOutput(): void
  /** Das Protokoll, das das Terminal bekam. */
  log: Pick<Logger, 'info'>
  /** Nur beim Start-Terminal: sein Ende, ohne `exit`, wenn die App den Prozess verloren gab. */
  ended?(exit?: PtyExit): void
  /** Nur bei einer Shell: Ihr belegter Arbeitsordner bis zum Prozessnachweis. */
  folderUse?: Disposable | undefined
  /** Nur bei einer Shell: ihre Nummer im Fenster, für Ausgabe und Ende. */
  shellId?: string
  /** Die Flusskontrolle der Ausgabe (`output-flow.ts`), für jede Art (terminal/78); `trackPty` legt sie an. */
  flow: OutputFlow
  /**
   * Nur bei einer Shell und einem direkten Terminal: die letzte Ausgabe fürs
   * Neuladen des Fensters (terminal/48, terminal/78). `claude attach` zeichnet
   * neu, ein Start-Terminal endet mit dem Neuladen (ADR 0026).
   */
  replay?: TerminalReplay
  /**
   * Nur bei einer Shell: welche es ist und wo sie startete, für die neue Seite
   * nach dem Neuladen; `number` ist die Nummer gleicher Titel, die das Fenster
   * vergab (`shell.numbered`, Entscheidung 19).
   */
  shellInfo?: { shell: string; folder: string; number?: number; name?: string; agent?: string }
}

/** Was ein Terminal mitbringt; Zeitgeber, das Warten aufs Ende und die Ereignisse der PTY kommen in `trackPty` dazu. */
export type RuntimeParts = Omit<Runtime, 'terminalId' | 'flow' | 'timers' | 'settled' | 'settle' | 'lost' | 'endOutput'>

/** Startet die PTY zur Wirkung `spawn`. */
export type Spawn = (effect: Extract<LifecycleEffect, { kind: 'spawn' }>) => Runtime

/** Je Art einer Wirkung, was sie tut; `spawn` startet die PTY zur Wirkung `spawn`. */
export type Performers<E extends { kind: string }> = {
  [K in E['kind']]: (effect: Extract<E, { kind: K }>, spawn?: Spawn) => void
}

/** Die Session, wie `claude attach` oder ein direkter PTY-Befehl sie startet. */
export interface AttachTarget {
  instanceId?: string | undefined
  permission?: () => import('../../shared/failure').Failure | undefined
  id: SessionId
  attachId?: AttachId | undefined
  /** Direkter Befehl für Anbieter ohne Hintergrund-Attach. */
  command?: TerminalCommand | undefined
  /** Der vorbereitete Aufruf von `claude attach` (`CliCalls.prepare`, cli-aufrufe/52); ein direkter Befehl hat keinen. */
  prepared?: PreparedCall | undefined
  /** Ermittelt nach dem Start einer neuen direkten PTY-Session die echte Session-ID beim Anbieter. */
  discoverSessionId?: ((output?: string) => Promise<SessionId | undefined>) | undefined
  onDiscovered?: ((sessionId: SessionId) => void) | undefined
  cwd: string
}

/** Was eine PTY zum Anhängen von außen braucht. Kommt aus dem Zusammenbau (app/compose.ts). */
export interface PtyParts extends TerminalObserver {
  /** Der Befehl zum Anhängen aus dem Aufruf, den die Route vorbereitet hat (`prepared`). */
  attachSession(session: Pick<AttachTarget, 'attachId' | 'prepared'>): TerminalCommand
  pty: PtyPort
  log: Pick<Logger, 'info'>
}

/**
 * Meldet dem Fenster das Terminal seiner Verbindung, mit Kennung und Art
 * (`terminal.opened`, terminal/77): vor jeder Ausgabe dieser Verbindung, denn
 * erst damit meldet sich das Fenster für `data` und `exit` an.
 */
export function announceTerminal({ owner, connection, terminalId, kind }: Runtime): void {
  if (connection !== undefined) publish(owner, terminal.opened, { connection, terminalId, kind })
}

/** Ausgabe an das Fenster, das das Terminal gerade zeigt, unter seiner Kennung. */
export function publishTerminalData(own: Runtime | undefined, phase: TerminalData['phase'], data: string): void {
  if (!own) return
  const { owner, terminalId, connection } = own
  if (data) own.flow.sent(data.length)
  publish(owner, terminal.data, { terminalId, phase, data, ...(connection !== undefined && { connection }) })
}

/** Die Nutzlast von `terminal.ended` (erweiterungen/14): Kennung, Art und wie es endete, nie Code oder Ausgabe. */
export function endedPayload({ terminalId, kind }: Pick<Runtime, 'terminalId' | 'kind'>, exit: PtyExit) {
  const end = exit.kind === 'exited' ? (exit.killed ? 'killed' : 'exited') : exit.kind
  return { terminalId, kind, end } as const
}

/** Das Ende eines Terminals ohne Session an sein Fenster; das einer Session meldet `report-exit`. */
function publishExit({ owner, terminalId, kind, connection }: Runtime, exit: PtyExit): void {
  publish(owner, terminal.exit, { terminalId, kind, exit, ...(connection !== undefined && { connection }) })
}

/**
 * Die Wirkungen des Lebenszyklus an den PTYs in `runtimes`. `changed` hört,
 * wenn eine Session in der App auf- oder zugeht.
 */
export function lifecyclePerformers(
  runtimes: Map<number, Runtime>,
  changed: (exitedId?: SessionId) => void
): Performers<LifecycleEffect> {
  const runtime = (pty: number): Runtime | undefined => runtimes.get(pty)
  const connected = (pty: number, connection: string | undefined): Runtime | undefined => {
    const own = runtime(pty)
    return connection === undefined || own?.connection === connection ? own : undefined
  }
  return {
    spawn(effect, spawn) {
      if (spawn) runtimes.set(effect.pty, spawn(effect))
    },
    write: ({ pty, data, connection }) => connected(pty, connection)?.pty.write(data),
    resize({ pty, size, connection }) {
      const own = connected(pty, connection)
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
    'end-output': ({ pty }) => runtime(pty)?.endOutput(),
    'report-exit'({ pty, sessionId, exit, stopping }) {
      const own = runtime(pty)
      if (!own) return
      const { connection, owner, terminalId, kind } = own
      publish(owner, terminal.exit, {
        terminalId,
        kind,
        sessionId,
        exit,
        ...(connection !== undefined && { connection }),
        ...(stopping && { stopping })
      })
    },
    changed: ({ exitedId }) => changed(exitedId),
    refused() {},
    settled: ({ pty }) => runtime(pty)?.settle(),
    lost: ({ pty }) => runtime(pty)?.lost(),
    'start-ended'({ pty, exit }) {
      const own = runtime(pty)
      // Ging es nicht wie gewohnt zu Ende, schreibt das Fenster den Grund ins Terminal.
      if (own && exit) publishExit(own, exit)
      own?.ended?.(exit)
    },
    'shell-exit'({ pty, exit }) {
      const own = runtime(pty)
      if (own?.shellId !== undefined) publishExit(own, exit)
    },
    acked: ({ pty, chars, connection }) => connected(pty, connection)?.flow.acked(chars),
    'shell-reopened'({ pty, connection }) {
      const own = runtime(pty)
      if (!own) return
      own.connection = connection
      announceTerminal(own)
      publishTerminalData(own, 'replay', '')
      own.flow.reset()
    },
    hold: ({ pty, data }) => runtime(pty)?.replay?.push(data),
    away: ({ pty }) => runtime(pty)?.flow.reset(),
    replay({ pty, rows, connection }) {
      const own = runtime(pty)
      if (!own?.replay) return
      own.connection = connection
      announceTerminal(own)
      own.flow.reset()
      if (rows !== undefined) own.replay.resize(rows)
      publishTerminalData(own, 'replay', own.replay.text())
    }
  }
}

/** Was der Lebenszyklus nicht mehr kennt, fällt aus `runtimes` heraus. */
export function forgetUnknown(runtimes: Map<number, Runtime>, lifecycle: Lifecycle): void {
  const attached = new Set(Object.values(lifecycle.attached).map((open) => open.pty))
  for (const pty of runtimes.keys()) {
    const ending = lifecycle.ending[pty]?.ending
    if (
      !(ending && ending.stage !== 'over') &&
      !(pty in lifecycle.starts || pty in lifecycle.shells || attached.has(pty))
    )
      runtimes.delete(pty)
  }
}

/** Auf welche Session-Terminals, Start-Terminals und Shells Quit noch wartet. */
export function pendingExitsOf(lifecycle: Lifecycle, runtimes: ReadonlyMap<number, Runtime>): Promise<void>[] {
  const endingStarts = Object.keys(lifecycle.starts).filter((pty) => lifecycle.starts[pty]!.ending)
  const endingShells = Object.keys(lifecycle.shells).filter((pty) => lifecycle.shells[pty]!.ending)
  return [...Object.keys(lifecycle.ending), ...endingStarts, ...endingShells].flatMap(
    (pty) => runtimes.get(Number(pty))?.settled ?? []
  )
}

/** Hängt die PTY an den Lebenszyklus: Ihre Ereignisse und Zeitgeber gehen an `dispatch`. */
export function trackPty(
  id: number,
  parts: RuntimeParts,
  dispatch: (event: LifecycleEvent) => void,
  observer: TerminalObserver
): Runtime {
  const { pty, timings, directWriter, folderUse, kind, log } = parts
  const terminalId = terminalIdOf(id)
  const observation = observeTerminal(observer, parts.owner, terminalId)
  // Start und Ende als Zeile `info` (architecture/120): Kennung, Art und wie es endete; nie Ordner, Befehl oder Ausgabe.
  log.info('terminal.start', { terminal: terminalId, kind })
  let settle!: () => void
  const settled = new Promise<void>((resolve) => (settle = resolve))
  const timers = namedTimers<LifecycleTimer>((timer) => dispatch({ type: 'timeout', pty: id, timer }))
  const output = pty.onData((data) => {
    timings?.output(data)
    dispatch({ type: 'output', pty: id, data })
  })
  pty.onExit((exit, processEnd) => {
    observation.ended(exit.kind === 'exited' ? 'ended' : 'unknown')
    log.info('terminal.end', {
      terminal: terminalId,
      kind,
      exit: exit.kind,
      ...(exit.kind === 'exited' && { code: exit.code })
    })
    // Die Belegung gilt für diese PTY, auch wenn der Lebenszyklus ihr nicht mehr nachläuft.
    if (processEnd) folderUse?.dispose()
    timings?.exited()
    const processEnded = processEnd === 'never-started' || (directWriter && processEnd === 'root-exited')
    dispatch({ type: 'exit', pty: id, exit, ...(processEnded && { processEnded: true }) })
  })
  void pty.started.then((started) => {
    if (!started) return
    observation.started(parts.direct?.instanceId ?? parts.shellInfo?.agent)
    dispatch({ type: 'started', pty: id })
  })
  return {
    ...parts,
    terminalId,
    flow: outputFlow(pty),
    timers,
    settled,
    settle,
    lost() {
      observation.ended('unknown')
      log.info('Terminal verloren', { afterForceMs: LOST_AFTER_MS })
    },
    endOutput: () => {
      output.dispose()
      parts.cursor.end()
    }
  }
}

const DISCOVERY_INTERVAL_MS = 1500

function watchDirectDiscovery(
  pty: PtyHandle,
  placeholderId: SessionId,
  discover: (output?: string) => Promise<SessionId | undefined>,
  onDiscovered: (sessionId: SessionId) => void
): void {
  let done = false
  let probing = false
  let lastProbe = 0
  let output = ''
  const canProbe = (force: boolean, now: number): boolean =>
    !done && !probing && (force || now - lastProbe >= DISCOVERY_INTERVAL_MS)
  const accept = (found: SessionId | undefined): void => {
    if (done || !found || found === placeholderId) return
    done = true
    dataListener.dispose()
    output = ''
    onDiscovered(found)
  }
  const probe = (force: boolean): void => {
    const now = Date.now()
    if (!canProbe(force, now)) return
    lastProbe = now
    probing = true
    void discover(output)
      .then(accept)
      .catch(() => {})
      .finally(() => {
        probing = false
      })
  }
  const dataListener = pty.onData((data) => {
    // Nur zur Zuordnung bis zum ersten bestätigten Gespräch, nie ins Protokoll schreiben.
    output = (output + data).slice(-8192)
    probe(false)
  })
  pty.onExit(() => {
    dataListener.dispose()
    probe(true)
  })
}

/** Startet `claude attach` für die Session in der PTY `id`; ihre Ausgabe geht an `owner`. */
export function openAttachPty(
  { attachSession, pty: ptyPort, log, ...observer }: PtyParts,
  session: AttachTarget,
  { pty: id, size, connection }: { pty: number; size: TerminalSize; connection?: string | undefined },
  owner: WindowConnection,
  dispatch: (event: LifecycleEvent) => void
): Runtime {
  let command: TerminalCommand
  let env: Record<string, string>
  try {
    command = session.command ?? attachSession(session)
    env = ptyEnvironment(command.env)
  } catch (error) {
    // Bis hier entstand kein Prozess. Nur die Schreibfreigabe dieser PTY ist wieder frei.
    dispatch({ type: 'exit', pty: id, exit: { kind: 'open-failed', error: String(error) }, processEnded: true })
    throw error
  }
  const pty = ptyPort.spawn({
    file: command.file,
    args: command.args,
    cwd: session.cwd,
    env,
    cols: size.cols,
    rows: size.rows,
    tree: session.command ? 'session' : 'descendants',
    ...(session.command && { agentSession: session.id })
  })
  if (session.discoverSessionId && session.onDiscovered) {
    watchDirectDiscovery(pty, session.id, session.discoverSessionId, session.onDiscovered)
  }
  // Nur ein direktes Terminal übersteht das Neuladen; die neue Seite bekommt seinen Puffer (terminal/78).
  const { id: sessionId, cwd, instanceId, permission } = session
  const replay = session.command ? terminalReplay(size.rows) : undefined
  // An die Verbindung, der das Terminal gerade gehört: Nach dem Neuladen wechselt sie (terminal/73).
  // Ausgabe kommt erst nach dem Start, also nach `tracked`.
  const cursor = steadyCursor((data) => {
    replay?.push(data)
    publishTerminalData(tracked, 'live', data)
  })
  // Hinter dem Filter: Die Login-Shell vor der Startmarke zählt nicht (terminal/26).
  const tracked = trackPty(
    id,
    {
      pty,
      kind: session.command ? 'direct' : 'attach',
      owner,
      connection,
      timings: terminalTimings(pty.started),
      directWriter: command.startMarker === null,
      ...(session.command && { direct: { id: sessionId, cwd, instanceId, ...(permission && { permission }) } }),
      ...(replay && { replay }),
      filter: startFilter(command.startMarker, (data) => cursor.push(data)),
      cursor,
      log
    },
    dispatch,
    observer
  )
  announceTerminal(tracked)
  return tracked
}

/** Der bestätigte Startkontext. Die Belegung geht nur beim Spawn an die PTY über. */
export interface ShellOpening {
  agent?: string
  command: ShellCommand
  cwd: string
  connection?: string
  takeFolderUse?: () => Disposable | undefined
  /** Der Lauf des Agenten in diesem Terminal (Codex); sein Token je Session endet mit der PTY. */
  agentRun?: TerminalRun | undefined
}

export function shellOpeningEvent(
  owner: WindowConnection,
  shellId: string,
  size: TerminalSize,
  opening: ShellOpening
): LifecycleEvent {
  const { agent, connection } = opening
  return {
    type: 'shell-open',
    owner: owner.id,
    shellId,
    size,
    ...(agent && { awaitView: true as const }),
    ...(connection !== undefined && { connection })
  }
}

export function openShellPty(
  { pty: port, log, ...observer }: PtyParts,
  { owner, shellId, opening }: { owner: WindowConnection; shellId: string; opening: ShellOpening },
  { pty: id, size }: { pty: number; size: TerminalSize },
  current: () => Runtime | undefined,
  dispatch: (event: LifecycleEvent) => void
): Runtime {
  const { command, cwd, connection, takeFolderUse } = opening
  const folderUse = takeFolderUse?.()
  const pty = port.spawn({
    file: command.file,
    args: command.args,
    cwd,
    env: ptyEnvironment(command.env),
    cols: size.cols,
    rows: size.rows,
    tree: 'session',
    ...(opening.agentRun && { agentRun: opening.agentRun })
  })
  const replay = terminalReplay(size.rows)
  const send = (data: string): void => {
    replay.push(data)
    publishTerminalData(current(), 'live', data)
  }
  const tracked = trackPty(
    id,
    {
      pty,
      kind: 'shell',
      owner,
      connection,
      log,
      filter: startFilter(null, send),
      cursor: { push: send, end() {} },
      shellId,
      folderUse,
      replay,
      shellInfo: { shell: command.name, folder: cwd, ...(opening.agent && { agent: opening.agent }) }
    },
    dispatch,
    observer
  )
  announceTerminal(tracked)
  return tracked
}
