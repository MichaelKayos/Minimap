/**
 * Fehler der Oberfläche gehen ins Protokoll des Hauptprozesses (A15), damit
 * sie auch in der gepackten App ohne Entwicklerwerkzeuge zu finden sind.
 * Geschickt werden Art, Meldung und Aufrufstellen, keine Inhalte von
 * Terminals oder Dateien: Meldungen von JSON-Fehlern fallen weg, wie im
 * Hauptprozess.
 */
import type { UiErrorReport } from '../../../shared/contract/app'

const OPERATION_LIMIT = 200
const TYPE_LIMIT = 100
const MESSAGE_LIMIT = 1000
const FRAME_LIMIT = 8
const FRAME_LENGTH = 500

export function uiErrorReport(operation: string, error: unknown): UiErrorReport {
  const isError = error instanceof Error
  const message = isError ? error.message : String(error)
  return {
    operation: operation.slice(0, OPERATION_LIMIT),
    type: (isError ? error.name : 'Error').slice(0, TYPE_LIMIT),
    message: error instanceof SyntaxError ? undefined : message.slice(0, MESSAGE_LIMIT),
    frames: isError
      ? (error.stack?.split('\n').slice(1, FRAME_LIMIT + 1) ?? []).map((frame) => frame.trim().slice(0, FRAME_LENGTH))
      : []
  }
}

type Send = (report: UiErrorReport) => void

/**
 * Wohin die Berichte gehen. Das Fenster setzt es beim Start; in einem
 * Arbeits-Thread der Vorschau gibt es die Brücke nicht, dort bleibt es bei der
 * Konsole des Threads.
 */
let sink: Send | undefined

export function sendErrorsTo(send: Send): void {
  sink = send
}

/** Wie `console.error`, dazu ins Protokoll. */
export function reportError(operation: string, error: unknown, send: Send | undefined = sink): void {
  console.error(`${operation}:`, error)
  try {
    send?.(uiErrorReport(operation, error))
  } catch {
    // Die Brücke ist weg, etwa beim Schließen: Die Konsole hat es.
  }
}

/** Was sonst niemand fängt. */
export function reportUncaught(target: EventTarget, send: Send | undefined = sink): void {
  target.addEventListener('error', (event) => {
    const failure = event as ErrorEvent
    const error: unknown = failure.error
    reportError('Nicht abgefangener Fehler', error ?? failure.message, send)
  })
  target.addEventListener('unhandledrejection', (event) => {
    reportError('Unbehandelte Ablehnung', (event as PromiseRejectionEvent).reason, send)
  })
}
