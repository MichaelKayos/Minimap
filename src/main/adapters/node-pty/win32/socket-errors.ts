import { EventEmitter } from 'node:events'
import { asObject } from '../../../../shared/util/as-object'

/**
 * WindowsTerminal.on lauscht nur auf der Ausgabe. node-pty 1.2.0-beta.19
 * schreibt über einen eigenen Socket, dessen Fehler sonst den Helfer und
 * damit alle Terminals beenden. Nur dieser Adapter kennt das interne Feld.
 */
export function withSocketErrors<T extends object>(pty: T) {
  const input = asObject(asObject(pty)['_agent'])['inSocket']
  return Object.assign(pty, {
    onError(listener: (error: Error) => void) {
      if ('on' in pty && typeof pty.on === 'function') pty.on('error', listener)
      if (input instanceof EventEmitter && input !== pty) input.on('error', listener)
    }
  })
}
