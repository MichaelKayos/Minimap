import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'

/**
 * Ein `Disposable` für viele, das Jüngste zuerst. Wirft eines, laufen die
 * übrigen trotzdem, und der Fehler steht unter `operation` im Protokoll (technik/163).
 */
export function disposeAll(all: readonly Disposable[], log: Pick<Logger, 'error'>, operation = 'Abbau'): Disposable {
  return {
    dispose() {
      for (const one of [...all].reverse()) {
        try {
          one.dispose()
        } catch (error) {
          log.error(operation, error)
        }
      }
    }
  }
}
