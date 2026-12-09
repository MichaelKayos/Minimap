/**
 * Aus einem Fehler, etwa einer abgelehnten Anfrage an den Hauptprozess, wird
 * ein Satz für die Oberfläche (U3). Eine abgelehnte Anfrage kommt vom Transport
 * ohne Vorsatz und markiert an (Zusage am Typ `Transport`); ein Fehler mit Art
 * zeigt seinen Text aus dem Katalog. Was über die erste Zeile hinausgeht, steht
 * unter „Details“.
 */
import { remoteFailure, type FailureKind } from '../../../shared/failure'
import { m } from '../composables/use-i18n'

export interface ReadableError {
  text: string
  /** Der ganze Text, wenn der Satz nur einen Teil zeigt. */
  details: string | undefined
  kind?: FailureKind
}

/** Länger wird der Satz nicht, der Rest steht unter „Details“. */
const MAX_LENGTH = 200

export function readableError(error: unknown): ReadableError {
  const failure = remoteFailure(error)
  const kind = failure ? { kind: failure.kind } : {}
  const message = (failure ? failure.message : plainMessage(error)).trim()
  if (!message) return { text: m().failures.common.unknown, details: undefined, ...kind }
  const [firstLine = ''] = message.split('\n')
  const text = firstLine.length > MAX_LENGTH ? `${firstLine.slice(0, MAX_LENGTH)}…` : firstLine
  return { text, details: text === message ? undefined : message, ...kind }
}

function plainMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return error === undefined || error === null ? '' : String(error)
}

/** Nur der Satz, für Stellen ohne Platz für „Details“. */
export function errorText(error: unknown): string {
  return readableError(error).text
}
