/** Ollama in den Einstellungen unter Anbieter (ollama-integration/09, G23): Zustand, Version und Modelle. */
import { ollama } from '../../../shared/contract/ollama'
import type { SessionId } from '../../../shared/brands'
import type { OllamaStatus } from '../../../shared/sessions/ollama'
import type { OllamaProbe } from '../../ports/ollama-api'
import type { AppRouter } from '../sender'

/** Ohne Probe im Zusammenbau (Tests, E2E mit Ersatzteilen) gilt Ollama als nicht installiert. */
export function routeOllama(router: AppRouter, probe: OllamaProbe | undefined) {
  async function status(): Promise<OllamaStatus> {
    if (!probe) return { availability: { state: 'not-installed' }, models: [] }
    const availability = await probe.availability()
    if (availability.state !== 'ready') return { availability, models: [] }
    const models = await probe.models()
    return { availability, models: 'value' in models ? models.value : [] }
  }
  const prompt = (sessionId: SessionId) => probe?.prompt?.(sessionId) ?? null
  return router.area(ollama, { status, prompt })
}
