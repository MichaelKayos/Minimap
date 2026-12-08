/**
 * Aus einem Fehler, etwa einer abgelehnten Anfrage an den Hauptprozess, wird
 * ein Satz für die Oberfläche (U3). Der Vorsatz von Electron fällt weg, ein
 * Fehler mit Art zeigt seinen Text aus dem Katalog. Was über die erste Zeile
 * hinausgeht, steht unter „Details“.
 */
import { remoteFailure, type FailureKind } from '../../shared/failure'
import { m } from './i18n'

export interface ReadableError {
  text: string
  /** Der ganze Text, wenn der Satz nur einen Teil zeigt. */
  details: string | undefined
  kind?: FailureKind
}

/**
 * „Error invoking remote method 'kanal': Error: “ und ein einfaches „Error: “,
 * für Fehler ohne Markierung, etwa von Electron selbst.
 */
const PREFIX = /^Error invoking remote method '[^']*': /
const ERROR_TYPE = /^[A-Za-z]*Error: /
/** Länger wird der Satz nicht, der Rest steht unter „Details“. */
const MAX_LENGTH = 200

export function readableError(error: unknown): ReadableError {
  const failure = remoteFailure(error)
  if (failure) return { text: failure.message || m().failures.common.unknown, details: undefined, kind: failure.kind }
  const raw = error instanceof Error ? error.message : error === undefined || error === null ? '' : String(error)
  const message = raw.replace(PREFIX, '').replace(ERROR_TYPE, '').trim()
  if (!message) return { text: m().failures.common.unknown, details: undefined }
  const [firstLine = ''] = message.split('\n')
  const text = firstLine.length > MAX_LENGTH ? `${firstLine.slice(0, MAX_LENGTH)}…` : firstLine
  return { text, details: text === message ? undefined : message }
}

/** Nur der Satz, für Stellen ohne Platz für „Details“. */
export function errorText(error: unknown): string {
  return readableError(error).text
}
