import { EventEmitter } from 'node:events'
import { asObject } from '../../../../shared/util/as-object'

/**
 * WindowsTerminal.on lauscht nur auf der Ausgabe. node-pty 1.2.0-beta.19
 * schreibt über einen eigenen Socket, dessen Fehler sonst den Helfer und
 * damit alle Terminals beenden. Nur dieser Adapter kennt das interne Feld.
 */
export function withSocketErrors<T extends object>(pty: T) {
  const agent = asObject(asObject(pty)['_agent'])
  const input = agent['inSocket']
  return Object.assign(pty, {
    // Dasselbe Objekt wie beim Start. Keine erneute Suche nach einer PID.
    readExitCode() {
      const code = agent['exitCode']
      return typeof code === 'number' && Number.isInteger(code) ? code : undefined
    },
    onError(listener: (error: Error) => void) {
      if ('on' in pty && typeof pty.on === 'function') Reflect.apply(pty.on, pty, ['error', listener])
      if (input instanceof EventEmitter && input !== pty) input.on('error', listener)
    }
  })
}
