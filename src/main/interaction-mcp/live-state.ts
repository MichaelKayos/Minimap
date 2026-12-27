/**
 * get_state mit Live-Feldern (agent-driven-interactions/18, Q25): Hat der Nutzer im Rahmen einzelne Felder der
 * gezeigten Fassung freigegeben, trägt der Stand zusätzlich `live` mit genau deren Werten aus dem lokalen Entwurf.
 * Ohne Freigabe, nach Widerruf und in einer anderen Fassung fehlt `live`; vorher bleibt jede Eingabe unsichtbar. Alle
 * übrigen Werkzeuge gehen unverändert weiter, Besitz und Fassung prüft der Controller davor.
 */
import type { Interaction } from '../../shared/interactions/interaction'
import type { LiveState } from '../../shared/interactions/live-fields'
import type { InteractionController } from '../ports/interaction-controller'

interface LiveSource {
  stateOf(interaction: Interaction): LiveState | undefined
}

export function createLiveState(parts: {
  controller: InteractionController
  live: LiveSource
  interactionOf(id: string): Interaction | undefined
}): InteractionController {
  const call: InteractionController['call'] = async (caller, request, signal) => {
    const answer = await parts.controller.call(caller, request, signal)
    if (request.tool !== 'get_state' || !('value' in answer)) return answer
    const interaction = parts.interactionOf(request.input.interactionId)
    const live = interaction && parts.live.stateOf(interaction)
    return live ? { value: { ...answer.value, live } } : answer
  }
  return { call }
}
