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

let folder: string | undefined

/** `undefined`: nur noch auf die Konsole. */
export function logToFolder(path: string | undefined): void {
  folder = path
}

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

export function logError(operation: string, error: unknown): void {
  console.error(`${operation}:`, error)
  if (!folder) return
  try {
    append(folder, errorLine(operation, error, new Date()))
  } catch (failure) {
    // Ein Fehler beim Protokollieren darf nichts anderes abbrechen.
    console.error('Protokoll schreiben:', failure)
  }
}

/** Eine Zeile zum Stand, keine Fehler. Nur Werte der App, nie Inhalte von Nutzern. */
function infoLine(operation: string, details: Record<string, unknown>, at: Date): string {
  return JSON.stringify({ at: at.toISOString(), level: 'info', operation, ...details })
}

export function logInfo(operation: string, details: Record<string, unknown>): void {
  console.log(`${operation}:`, details)
  if (!folder) return
  try {
    append(folder, infoLine(operation, details, new Date()))
  } catch (failure) {
    console.error('Protokoll schreiben:', failure)
  }
}

/**
 * Ein Fehler der Oberfläche (A15). Sie schickt nur Art, Meldung und
 * Aufrufstellen, gekürzt wie hier; Meldungen von JSON-Fehlern lässt sie weg.
 */
function logUiError(report: {
  operation: string
  type: string
  message?: string | undefined
  frames: string[]
}): void {
  const operation = `renderer: ${report.operation}`
  console.error(`${operation}:`, report.type, report.message ?? '')
  if (!folder) return
  try {
    append(folder, JSON.stringify({
      at: new Date().toISOString(),
      operation,
      type: report.type,
      message: report.message,
      frames: report.frames
    }))
  } catch (failure) {
    console.error('Protokoll schreiben:', failure)
  }
}

/** Wie `logUiError`, aber begrenzt (Nachlauf 01). `limit`: die Grenze des meldenden Fensters. */
export function reportUiError(
  limit: ReturnType<typeof rateLimit>,
  report: Parameters<typeof logUiError>[0],
  now = Date.now()
): void {
  const { allowed, droppedBefore } = limit.take(now)
  if (droppedBefore > 0) logInfo('Fehler der Oberfläche verworfen', { count: droppedBefore })
  if (allowed) logUiError(report)
}

export const logger: Logger = { error: logError, info: logInfo }

/**
 * Protokolliert, was sonst niemand fängt. Für Ausnahmen der Monitor, damit
 * Electron weiter seinen Fehlerdialog zeigt. Unbehandelte Ablehnungen lassen
 * den Hauptprozess von Electron weiterlaufen; ein Handler ändert daran nichts.
 */
export function logUncaught(target: NodeJS.Process = process): { dispose(): void } {
  const exception = (error: Error): void => logError('Nicht abgefangene Ausnahme', error)
  const rejection = (reason: unknown): void => logError('Unbehandelte Ablehnung', reason)
  target.on('uncaughtExceptionMonitor', exception)
  target.on('unhandledRejection', rejection)
  return {
    dispose() {
      target.removeListener('uncaughtExceptionMonitor', exception)
      target.removeListener('unhandledRejection', rejection)
    }
  }
}
