/**
 * Die Ausnahme von der Vertrauensfrage für den Lader (erweiterungen/32, Entscheidung 4): Er fragt die Fähigkeit
 * `trust-exemption` und kennt keinen Anbieter. Geschlossen bei Fehlern: Nur `{ value: true }` hebt die Frage auf; kein
 * Anbieter, `unavailable` oder ein Wurf heißt, die Frage gilt.
 */
import type { AbsolutePath } from '../../../shared/brands'
import type { Logger } from '../../ports/logger'
import type { Capabilities } from './capabilities'

export function exemptOf(
  capabilities: Pick<Capabilities, 'get'>,
  log: Pick<Logger, 'error'>
): (id: string, environment?: AbsolutePath) => boolean {
  return (id, environment) => {
    const provider = capabilities.get('trust-exemption')
    if (!provider) return false
    try {
      const answer = provider.covers(environment === undefined ? { id } : { id, environment })
      return 'value' in answer && answer.value
    } catch (error) {
      log.error('Ausnahme von der Vertrauensfrage', error)
      return false
    }
  }
}

/** Der Entwicklungsordner für die Werkzeuge „extensions“; ohne Anbieter oder mit Grund keiner. */
export function developmentFolderOf(capabilities: Pick<Capabilities, 'get'>): () => AbsolutePath | undefined {
  return () => {
    try {
      const answer = capabilities.get('trust-exemption')?.folder()
      return answer && 'value' in answer ? answer.value : undefined
    } catch {
      return undefined
    }
  }
}
