/**
 * Protokoll des Hauptprozesses. Eine gepackte App unter Windows hat keine
 * Konsole, darum schreibt die App Fehler zusätzlich in eine Datei, sobald
 * `logToFolder` den Ordner nennt (`app.getPath('logs')`).
 *
 * Keine Inhalte aus Transkripten, Terminals oder Prozess-Dateien: Die App
 * protokolliert nur, was misslang, und die Fehlermeldung. Meldungen von
 * JSON-Fehlern enthalten Teile der gelesenen Datei und fallen deshalb weg.
 */
import { appendFileSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { Logger } from './ports/logger'
import type { rateLimit } from './rate-limit'

const FILE_LIMIT = 1024 * 1024
const MESSAGE_LIMIT = 1000
const FRAME_LIMIT = 8

/** Eine Zeile JSON. */
export function errorLine(operation: string, error: unknown, at: Date): string {
  const isError = error instanceof Error
  const message = isError ? error.message : String(error)
  return JSON.stringify({
    at: at.toISOString(),
    operation,
    type: isError ? error.name : 'Error',
    message: error instanceof SyntaxError ? undefined : message.slice(0, MESSAGE_LIMIT),
    frames: isError ? error.stack?.split('\n').slice(1, FRAME_LIMIT + 1).map((frame) => frame.trim()) : undefined
  })
}

/**
 * Synchron: Bei `uncaughtException` endet der Prozess womöglich gleich danach,
 * und zwei Meldungen bleiben in ihrer Reihenfolge.
 */
function append(directory: string, line: string): void {
  mkdirSync(directory, { recursive: true })
  const file = join(directory, 'main.log')
  let size = 0
  try {
    size = statSync(file).size
  } catch {
    // Die Datei gibt es noch nicht.
  }
  if (size >= FILE_LIMIT) renameSync(file, join(directory, 'main.previous.log'))
  appendFileSync(file, line + '\n')
}

/** Eine Zeile zum Stand, keine Fehler. Nur Werte der App, nie Inhalte von Nutzern. */
function infoLine(operation: string, details: Record<string, unknown>, at: Date): string {
  return JSON.stringify({ at: at.toISOString(), level: 'info', operation, ...details })
}

/** Ein Fehler der Oberfläche (A15), wie sie ihn schickt. */
interface UiErrorReport {
  operation: string
  type: string
  message?: string | undefined
  frames: string[]
}

/** Das Protokoll in `folder`; `undefined`: nur auf die Konsole. */
export function folderLog(folder: string | undefined) {
  /** Ein Fehler beim Protokollieren darf nichts anderes abbrechen. */
  function write(line: () => string): void {
    if (!folder) return
    try {
      append(folder, line())
    } catch (failure) {
      console.error('Protokoll schreiben:', failure)
    }
  }

  return {
    error(operation: string, error: unknown): void {
      console.error(`${operation}:`, error)
      write(() => errorLine(operation, error, new Date()))
    },

    info(operation: string, details: Record<string, unknown>): void {
      console.log(`${operation}:`, details)
      write(() => infoLine(operation, details, new Date()))
    },

    /**
     * Ein Fehler der Oberfläche (A15). Sie schickt nur Art, Meldung und
     * Aufrufstellen, gekürzt wie hier; Meldungen von JSON-Fehlern lässt sie weg.
     */
    uiError(report: UiErrorReport): void {
      const operation = `renderer: ${report.operation}`
      console.error(`${operation}:`, report.type, report.message ?? '')
      write(() => JSON.stringify({
        at: new Date().toISOString(),
        operation,
        type: report.type,
        message: report.message,
        frames: report.frames
      }))
    }
  }
}

/** Das Protokoll, wie `folderLog` es anlegt. */
type FolderLog = ReturnType<typeof folderLog>

/**
 * Das Protokoll des Prozesses. Die einzige Senke auf Modulebene, die bleibt
 * (technik/124): Gut 30 Module protokollieren über `logError`, ohne dass der
 * Zusammenbau sie kennt. `app/compose.ts` nennt den Ordner, sobald die Hülle ihn sagt.
 */
let processLog = folderLog(undefined)

/** `undefined`: nur noch auf die Konsole. */
export function logToFolder(path: string | undefined): void {
  processLog = folderLog(path)
}

export function logError(operation: string, error: unknown): void {
  processLog.error(operation, error)
}

export function logInfo(operation: string, details: Record<string, unknown>): void {
  processLog.info(operation, details)
}

export const logger: Logger = { error: logError, info: logInfo }

/** Wie `uiError`, aber begrenzt (Nachlauf 01). `limit`: die Grenze des meldenden Fensters. */
export function uiErrorReporter(log: Pick<FolderLog, 'info' | 'uiError'>) {
  return (limit: ReturnType<typeof rateLimit>, report: UiErrorReport, now = Date.now()): void => {
    const { allowed, droppedBefore } = limit.take(now)
    if (droppedBefore > 0) log.info('Fehler der Oberfläche verworfen', { count: droppedBefore })
    if (allowed) log.uiError(report)
  }
}

/** Fehler der Oberfläche im Protokoll des Prozesses. */
export const reportUiError = uiErrorReporter({
  info: logInfo,
  uiError: (report) => processLog.uiError(report)
})

/**
 * Protokolliert, was sonst niemand fängt. Für Ausnahmen der Monitor, damit
 * Electron weiter seinen Fehlerdialog zeigt. Unbehandelte Ablehnungen lassen
 * den Hauptprozess von Electron weiterlaufen; ein Handler ändert daran nichts.
 */
export function logUncaught(target: NodeJS.Process, log: Pick<Logger, 'error'>): { dispose(): void } {
  const exception = (error: Error): void => log.error('Nicht abgefangene Ausnahme', error)
  const rejection = (reason: unknown): void => log.error('Unbehandelte Ablehnung', reason)
  target.on('uncaughtExceptionMonitor', exception)
  target.on('unhandledRejection', rejection)
  return {
    dispose() {
      target.removeListener('uncaughtExceptionMonitor', exception)
      target.removeListener('unhandledRejection', rejection)
    }
  }
}
