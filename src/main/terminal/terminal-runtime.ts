/**
 * Die PTYs der Terminals: was zu einer PTY gehört, solange der Lebenszyklus
 * sie kennt, wie ihre Ereignisse und Zeitgeber zum Lebenszyklus kommen und wie
 * seine Wirkungen sie erreichen (Schreiben, Größe, Beenden, Ausgabe, Ende).
 * Ausgeführt werden die Wirkungen nur von `dispatch` in `terminals.ts`
 * (technik/129, terminal/29); hier steht, was eine einzelne Wirkung tut.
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
import { shell } from '../../shared/contract/shell'
import type { PtyExit, ShellData, TerminalSize } from '../../shared/terminal'
import { publish } from '../page/publish'
import type { Page } from '../ports/page'
import type { AttachId, TerminalCommand } from '../ports/claude-cli'
import type { ShellCommand } from '../ports/host-platform'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import type { PtyHandle, PtyPort } from '../ports/pty'
import { namedTimers, ptyEnvironment } from './terminal-pty'
import { terminalTimings, type TerminalTimings } from './terminal-timings'
import { shellReplay, type ShellReplay } from './shell-replay'
import type { SessionId } from '../../shared/brands'

/** Was zu einer PTY gehört, solange der Lebenszyklus sie kennt. */
export interface Runtime {
  pty: PtyHandle
  /** Das Fenster, das dieses Terminal zeigt. Verglichen wird seine `id`. */
  owner: Page
  /** Die Verbindung des Renderers, der dieses Attach oder diese Shell geöffnet hat. */
  connection?: string | undefined
  /** Nur beim Anhängen: Die Aufzeichnung misst `claude attach`. */
  timings?: TerminalTimings
  /** Claude läuft direkt als Wurzel der PTY, ohne Shell-Wrapper. */
  directWriter?: boolean
  /** Ohne die Startdateien der Shell (terminal/26), dann durch `cursor`. */
  filter: OutputFilter
  cursor: OutputBatcher
  timers: ReturnType<typeof namedTimers<LifecycleTimer>>
  /** Erfüllt sich, sobald niemand mehr auf das Ende warten muss. */
  settled: Promise<void>
  settle(): void
  endOutput(): void
  /** Das Protokoll, das das Terminal bekam. */
  log: Pick<Logger, 'info'>
  /** Nur beim Start-Terminal: sein Ende, ohne `exit`, wenn die App den Prozess verloren gab. */
  ended?(exit?: PtyExit): void
  /** Nur bei einer Shell: Ihr belegter Arbeitsordner bis zum Prozessnachweis. */
  folderUse?: Disposable | undefined
  /** Nur bei einer Shell: ihre Nummer im Fenster, für Ausgabe und Ende. */
  shellId?: string
  /** Nur bei einer Shell: die Flusskontrolle ihrer Ausgabe (`output-flow.ts`). */
  flow?: OutputFlow
  /** Nur bei einer Shell: ihre letzte Ausgabe fürs Neuladen des Fensters (terminal/48). */
  replay?: ShellReplay
  /**
   * Nur bei einer Shell: welche es ist und wo sie startete, für die neue Seite
   * nach dem Neuladen; `number` ist die Nummer gleicher Titel, die das Fenster
   * vergab (`shell.numbered`, Entscheidung 19).
   */
  shellInfo?: { shell: string; folder: string; number?: number; name?: string }
}

/** Was ein Terminal mitbringt; Zeitgeber, das Warten aufs Ende und die Ereignisse der PTY kommen in `trackPty` dazu. */
export type RuntimeParts = Omit<Runtime, 'timers' | 'settled' | 'settle' | 'endOutput'>

/** Startet die PTY zur Wirkung `spawn`. */
export type Spawn = (effect: Extract<LifecycleEffect, { kind: 'spawn' }>) => Runtime

/** Je Art einer Wirkung, was sie tut; `spawn` startet die PTY zur Wirkung `spawn`. */
export type Performers<E extends { kind: string }> = {
  [K in E['kind']]: (effect: Extract<E, { kind: K }>, spawn?: Spawn) => void
}

/** Die Session, wie `claude attach` sie startet. */
export interface AttachTarget {
  id: SessionId
  attachId: AttachId
  cwd: string
}

/** Was eine PTY zum Anhängen von außen braucht. Kommt aus dem Zusammenbau (app/compose.ts). */
export interface PtyParts {
  attachSession(id: AttachId): TerminalCommand
  pty: PtyPort
  log: Pick<Logger, 'info'>
}

function publishShellData(own: Runtime | undefined, phase: ShellData['phase'], data: string): void {
  if (own?.shellId === undefined) return
  const { owner, shellId, connection } = own
  if (data) own.flow?.sent(data.length)
  publish(owner, shell.data, { shellId, phase, data, ...(connection !== undefined && { connection }) })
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
      const { connection, owner } = own
      publish(owner, terminal.exit, {
        sessionId,
        exit,
        ...(connection !== undefined && { connection }),
        ...(stopping && { stopping })
      })
    },
    changed: ({ exitedId }) => changed(exitedId),
    refused() {},
    settled: ({ pty }) => runtime(pty)?.settle(),
    lost: ({ pty }) => runtime(pty)?.log.info('Terminal verloren', { afterForceMs: LOST_AFTER_MS }),
    'start-ended': ({ pty, exit }) => runtime(pty)?.ended?.(exit),
    'shell-exit'({ pty, exit }) {
      const own = runtime(pty)
      if (own?.shellId === undefined) return
      const { owner, shellId, connection } = own
      publish(owner, shell.exit, { shellId, exit, ...(connection !== undefined && { connection }) })
    },
    'shell-acked'({ pty, chars, connection }) {
      const own = runtime(pty)
      if (own?.connection === connection) own?.flow?.acked(chars)
    },
    'shell-reopened'({ pty, connection }) {
      const own = runtime(pty)
      if (!own) return
      own.connection = connection
      publishShellData(own, 'replay', '')
      own.flow?.reset()
    },
    'shell-hold': ({ pty, data }) => runtime(pty)?.replay?.push(data),
    'shell-away': ({ pty }) => runtime(pty)?.flow?.reset(),
    'shell-replay'({ pty, rows, connection }) {
      const own = runtime(pty)
      if (own?.shellId === undefined || !own.replay) return
      own.connection = connection
      own.flow?.reset()
      if (rows !== undefined) own.replay.resize(rows)
      publishShellData(own, 'replay', own.replay.text())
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
export function trackPty(id: number, parts: RuntimeParts, dispatch: (event: LifecycleEvent) => void): Runtime {
  const { pty, timings, directWriter, folderUse } = parts
  let settle!: () => void
  const settled = new Promise<void>((resolve) => (settle = resolve))
  const timers = namedTimers<LifecycleTimer>((timer) => dispatch({ type: 'timeout', pty: id, timer }))
  const output = pty.onData((data) => {
    timings?.output(data)
    dispatch({ type: 'output', pty: id, data })
  })
  pty.onExit((exit, processEnd) => {
    // Die Belegung gilt für diese PTY, auch wenn der Lebenszyklus ihr nicht mehr nachläuft.
    if (processEnd) folderUse?.dispose()
    timings?.exited()
    const processEnded = processEnd === 'never-started' || (directWriter && processEnd === 'root-exited')
    dispatch({ type: 'exit', pty: id, exit, ...(processEnded && { processEnded: true }) })
  })
  void pty.started.then((started) => started && dispatch({ type: 'started', pty: id }))
  return {
    ...parts,
    timers,
    settled,
    settle,
    endOutput: () => {
      output.dispose()
      parts.cursor.end()
    }
  }
}

/** Startet `claude attach` für die Session in der PTY `id`; ihre Ausgabe geht an `owner`. */
export function openAttachPty(
  { attachSession, pty: ptyPort, log }: PtyParts,
  session: AttachTarget,
  { pty: id, size, connection }: { pty: number; size: TerminalSize; connection?: string | undefined },
  owner: Page,
  dispatch: (event: LifecycleEvent) => void
): Runtime {
  let command: TerminalCommand
  let env: Record<string, string>
  try {
    command = attachSession(session.attachId)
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
    tree: 'descendants'
  })
  const cursor = steadyCursor((data) => {
    publish(owner, terminal.data, { sessionId: session.id, data, ...(connection !== undefined && { connection }) })
  })
  // Hinter dem Filter: Die Login-Shell vor der Startmarke zählt nicht (terminal/26).
  return trackPty(
    id,
    {
      pty,
      owner,
      connection,
      timings: terminalTimings(pty.started),
      directWriter: command.startMarker === null,
      filter: startFilter(command.startMarker, (data) => cursor.push(data)),
      cursor,
      log
    },
    dispatch
  )
}

/** Der bestätigte Startkontext. Die Belegung geht nur beim Spawn an die PTY über. */
export interface ShellOpening {
  command: ShellCommand
  cwd: string
  connection?: string
  takeFolderUse?: () => Disposable | undefined
}

export function openShellPty(
  { pty: port, log }: PtyParts,
  { owner, shellId, opening }: { owner: Page; shellId: string; opening: ShellOpening },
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
    tree: 'session'
  })
  const replay = shellReplay(size.rows)
  const send = (data: string): void => {
    replay.push(data)
    publishShellData(current(), 'live', data)
  }
  return trackPty(
    id,
    {
      pty,
      owner,
      connection,
      log,
      filter: startFilter(null, send),
      cursor: { push: send, end() {} },
      shellId,
      folderUse,
      flow: outputFlow(pty),
      replay,
      shellInfo: { shell: command.name, folder: cwd }
    },
    dispatch
  )
}
