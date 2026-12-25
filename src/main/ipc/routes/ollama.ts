/**
 * Ollama in den Einstellungen unter Anbieter (ollama-integration/09, G23): Zustand, Version und Modelle. Dazu der
 * Systemprompt einer Session für die Session-Details (G17), nur für Sessions der Umgebung des Fensters (kosten/23).
 */
import { ollama } from '../../../shared/contract/ollama'
import type { SessionId } from '../../../shared/brands'
import type { OllamaStatus } from '../../../shared/sessions/ollama'
import type { OllamaProbe } from '../../ports/ollama-api'
import type { Connection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import type { NativeSessions } from '../../sessions'
import type { AppRouter } from '../sender'

/** Ohne Probe im Zusammenbau (Tests, E2E mit Ersatzteilen) gilt Ollama als nicht installiert. */
export function routeOllama(
  router: AppRouter,
  probe: OllamaProbe | undefined,
  sessions: Pick<NativeSessions, 'find'>,
  windows: Pick<WindowRegistry, 'environmentOf'>
) {
  async function status(): Promise<OllamaStatus> {
    if (!probe) return { availability: { state: 'not-installed' }, models: [] }
    const availability = await probe.availability()
    if (availability.state !== 'ready') return { availability, models: [] }
    const models = await probe.models()
    // Ein bereiter Server ohne lesbare Liste ist nicht „Bereit ohne Modelle“: Der Grund geht mit.
    return 'value' in models
      ? { availability, models: models.value }
      : { availability, models: [], modelsReason: 'unreadable' }
  }
  /** `null` auch für eine Session einer anderen Umgebung und für ein Fenster ohne Umgebung: Der Prompt nennt Ordner und `AGENTS.md`. */
  function prompt(sessionId: SessionId, page: Connection): string | null {
    const root = page.isClosed() ? undefined : windows.environmentOf(page)?.path
    if (!root || 'reason' in sessions.find(root, sessionId)) return null
    return probe?.prompt?.(sessionId) ?? null
  }
  return router.area(ollama, { status, prompt })
}
