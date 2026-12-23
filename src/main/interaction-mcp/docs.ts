/**
 * get_docs vor dem Controller (agent-driven-interactions/14, Q70, Q90): liest nur die Doku aus
 * `shared/interactions/docs/` und fragt weder Speicher noch Modell. Alle übrigen Werkzeuge gehen unverändert weiter.
 */
import { readDoc } from '../../shared/interactions/docs'
import type { InteractionController } from '../ports/interaction-controller'

export function createDocs({ controller }: { controller: InteractionController }): InteractionController {
  const call: InteractionController['call'] = (caller, request, signal) =>
    request.tool === 'get_docs'
      ? Promise.resolve(readDoc(request.input.path, request.input.majorVersion))
      : controller.call(caller, request, signal)
  return { call }
}
