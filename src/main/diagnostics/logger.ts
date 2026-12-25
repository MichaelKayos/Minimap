/**
 * Protokoll des Hauptprozesses als Strom (architecture/120, Q33): jede Zeile als JSON
 * mit Zeit, Stufe (`error`, `warn`, `info`, `debug`), Vorgang und, während einer
 * Anfrage der Oberfläche, deren Kennung (`requestId`). Jede Zeile geht auf
 * stdout und in eine Datei im Ordner, den `folderLog` bekommt
 * (`app.getPath('logs')`), denn eine gepackte App unter Windows hat keine
 * Konsole. Kein Zustand auf Modulebene: `app/compose.ts` legt das Protokoll an
 * und reicht es als Parameter weiter.
 *
 * Keine Inhalte aus Transkripten, Terminals oder Prozess-Dateien: Die App
 * protokolliert nur, was misslang, und die Fehlermeldung. Meldungen von
 * JSON-Fehlern enthalten Teile der gelesenen Datei und fallen deshalb weg.
 */
import { appendFileSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import { UNLIMITED_ATTEMPT } from '../ports/remote-control'
import type { rateLimit } from './rate-limit'
import { createTraceStore } from './trace-store'
import { createRequestContext } from './request-context'
import { reportEnvNotes, type EnvReading } from '../../shared/env-catalog'

const FILE_LIMIT = 1024 * 1024
const MESSAGE_LIMIT = 1000
const FRAME_LIMIT = 8

/**
 * In welche Datei der Vorgang schreibt: Was ein fremdes Gerät beliebig oft oder unter beliebig vielen Adressen auslösen
 * kann, verdrängt `main.log` nicht.
 */
const fileOf = (operation: string) => (operation === UNLIMITED_ATTEMPT ? 'pairing' : 'main')

/** Die Stufen, die `MINIMAP_LOG_LEVEL` kennt (`shared/env-catalog.ts`). */
type LogLevel = 'error' | 'warn' | 'info' | 'debug'

/** Je Stufe, wie gesprächig sie ist: Eine Zeile steht im Protokoll, wenn ihr Rang die Stufe nicht übersteigt. */
const RANK: Record<LogLevel, number> = { error: 0, warn: 1, info: 2, debug: 3 }

/** Eine Zeile JSON; die festen Felder zuerst, dann was der Vorgang mitgibt. */
function entry(
  level: LogLevel,
  operation: string,
  fields: Record<string, unknown>,
  at: Date,
  requestId?: string
): string {
  return JSON.stringify({
    at: at.toISOString(),
    level,
    ...(requestId !== undefined && { requestId }),
    operation,
    ...fields
  })
}

/** Eine Zeile JSON zu einem Fehler. */
export function errorLine(operation: string, error: unknown, at: Date, requestId?: string): string {
  const isError = error instanceof Error
  const message = isError ? error.message : String(error)
  return entry(
    'error',
    operation,
    {
      type: isError ? error.name : 'Error',
      message: error instanceof SyntaxError ? undefined : message.slice(0, MESSAGE_LIMIT),
      frames: isError
        ? error.stack
            ?.split('\n')
            .slice(1, FRAME_LIMIT + 1)
            .map((frame) => frame.trim())
        : undefined
    },
    at,
    requestId
  )
}

/**
 * Synchron: Bei `uncaughtException` endet der Prozess womöglich gleich danach,
 * und zwei Meldungen bleiben in ihrer Reihenfolge. Jede Datei hat dieselbe Grenze und eine vorige.
 */
function append(directory: string, name: string, line: string): void {
  mkdirSync(directory, { recursive: true })
  const file = join(directory, `${name}.log`)
  let size = 0
  try {
    size = statSync(file).size
  } catch {
    // Die Datei gibt es noch nicht.
  }
  if (size >= FILE_LIMIT) renameSync(file, join(directory, `${name}.previous.log`))
  appendFileSync(file, line + '\n')
}

/**
 * Die Zeile auf stdout. `console.log` schreibt auf `process.stdout` und schluckt
 * Fehler des Stroms (EPIPE, EBADF); ohne Konsole, wie in einer gepackten App
 * unter Windows, gibt Node einen Strom, der verwirft. Wirft trotzdem etwas,
 * bleibt die Zeile in der Datei: Das Protokoll bricht nichts ab.
 */
function toStdout(line: string): void {
  try {
    console.log(line)
  } catch {
    // Kein stdout: Die Datei hat die Zeile.
  }
}

/**
 * Fehler von stdout, die später kommen (Windows schreibt in eine Pipe
 * asynchron, etwa EPIPE, wenn der Leser fort ist), würden ohne Zuhörer den
 * Prozess beenden. `logUncaught` meldet den Zuhörer an und beim Abbau ab.
 */
function guardStdout(stream: Pick<NodeJS.EventEmitter, 'on' | 'removeListener'>): Disposable {
  const ignore = (): void => {}
  stream.on('error', ignore)
  return { dispose: () => void stream.removeListener('error', ignore) }
}

/** Ein Fehler der Oberfläche (A15), wie sie ihn schickt. */
interface UiErrorReport {
  operation: string
  type: string
  message?: string | undefined
  frames: string[]
}

/** Wie viel das Protokoll schreibt und woher es die Kennung des Vorgangs nimmt. */
interface LogOptions {
  stdout?: boolean
  /** Ohne: `info`. */
  level?: LogLevel
  /** Die Kennung des laufenden Vorgangs (`createRequestContext`), sonst keine. */
  requestId?: () => string | undefined
}

/** Das Protokoll in `folder` und auf stdout; ohne `folder` nur auf stdout. */
export function folderLog(
  folder: string | undefined,
  { stdout = true, level = 'info', requestId = () => undefined }: LogOptions = {}
) {
  /** Ein Fehler beim Protokollieren darf nichts anderes abbrechen. */
  function toFile(line: string, name: string): void {
    if (!folder) return
    try {
      append(folder, name, line)
    } catch (failure) {
      try {
        console.error('Protokoll schreiben:', failure)
      } catch {
        // Auch keine Konsole: nichts mehr zu tun.
      }
    }
  }

  /** Schreibt die Zeile, wenn die Stufe sie zulässt; gebaut wird sie erst dann. */
  function write(lineLevel: LogLevel, line: (at: Date, requestId?: string) => string, file = 'main'): void {
    if (RANK[lineLevel] > RANK[level]) return
    const text = line(new Date(), requestId())
    if (stdout) toStdout(text)
    toFile(text, file)
  }

  const detailed =
    (lineLevel: LogLevel) =>
    (operation: string, details: Record<string, unknown>): void =>
      write(lineLevel, (at, id) => entry(lineLevel, operation, details, at, id), fileOf(operation))

  return {
    error(operation: string, error: unknown): void {
      write('error', (at, id) => errorLine(operation, error, at, id))
    },
    warn: detailed('warn'),
    info: detailed('info'),
    debug: detailed('debug'),

    /**
     * Ein Fehler der Oberfläche (A15). Sie schickt nur Art, Meldung und
     * Aufrufstellen, gekürzt wie hier; Meldungen von JSON-Fehlern lässt sie weg.
     */
    uiError(report: UiErrorReport): void {
      write('error', (at, id) =>
        entry(
          'error',
          `renderer: ${report.operation}`,
          { type: report.type, message: report.message, frames: report.frames },
          at,
          id
        )
      )
    }
  } satisfies Logger & { uiError(report: UiErrorReport): void }
}

/**
 * Das eine Protokoll des Prozesses mit dem Kontext der Vorgänge, den der Router
 * bekommt (architecture/120). Die Stufe kommt aus `MINIMAP_LOG_LEVEL` (ohne Katalog:
 * `info`). Es beginnt mit der Zeile `app.start`, `start` sind Werte der App wie
 * Version und System; danach die Befunde des Katalogs (`reportEnvNotes`).
 */
export function processLog(
  folder: string | undefined,
  env: EnvReading | undefined,
  start: Record<string, unknown>,
  stdout = true
) {
  const requests = createRequestContext()
  const log = folderLog(folder, { stdout, level: env?.values.MINIMAP_LOG_LEVEL ?? 'info', requestId: requests.current })
  log.info('app.start', start)
  reportEnvNotes(log, env?.notes ?? [])
  return { log, requests, traces: createTraceStore(requests.current) }
}

/**
 * Das Protokoll, wie `folderLog` es anlegt. `app/compose.ts` legt es einmal an
 * und reicht es weiter; die Teile nehmen davon, was sie brauchen, meist `Logger`
 * (architecture/80).
 */
export type FolderLog = ReturnType<typeof folderLog>

/** Wie `uiError`, aber begrenzt (Nachlauf 01). `limit`: die Grenze des meldenden Fensters. */
export function uiErrorReporter(log: Pick<FolderLog, 'info' | 'uiError'>) {
  return (limit: ReturnType<typeof rateLimit>, report: UiErrorReport, now = Date.now()): void => {
    const { allowed, droppedBefore } = limit.take(now)
    if (droppedBefore > 0) log.info('Fehler der Oberfläche verworfen', { count: droppedBefore })
    if (allowed) log.uiError(report)
  }
}

/**
 * Protokolliert, was sonst niemand fängt. Für Ausnahmen der Monitor, damit
 * Electron weiter seinen Fehlerdialog zeigt. Unbehandelte Ablehnungen lassen
 * den Hauptprozess von Electron weiterlaufen; ein Handler ändert daran nichts.
 * Fehler von stdout fängt `guardStdout` (architecture/120).
 */
export function logUncaught(target: NodeJS.Process, log: Pick<Logger, 'error'>): { dispose(): void } {
  const exception = (error: Error): void => log.error('Nicht abgefangene Ausnahme', error)
  const rejection = (reason: unknown): void => log.error('Unbehandelte Ablehnung', reason)
  target.on('uncaughtExceptionMonitor', exception)
  target.on('unhandledRejection', rejection)
  const stdout = guardStdout(target.stdout)
  return {
    dispose() {
      target.removeListener('uncaughtExceptionMonitor', exception)
      target.removeListener('unhandledRejection', rejection)
      stdout.dispose()
    }
  }
}
