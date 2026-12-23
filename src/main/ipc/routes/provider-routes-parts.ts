/**
 * Die Routen der Anbieter für `routeAll`: Auswahl, Vorgaben und Richtlinie (`routeProviders`), dazu Zustand und
 * Modelle von Ollama (`routeOllama`, ollama-integration/09).
 */
import type { ScopeOf } from '../../page/connection-scope'
import type { Disposable } from '../../ports/disposable'
import type { OllamaProbe } from '../../ports/ollama-api'
import type { WindowRegistry } from '../../ports/window-registry'
import type { ProviderPolicy, ProviderPreferencesPort, ProviderRegistry } from '../../providers'
import type { AppRouter } from '../sender'
import { routeOllama } from './ollama'
import { routeProviders } from './providers'

interface ProviderRouteParts {
  providers: ProviderRegistry
  policy: ProviderPolicy
  preferences: ProviderPreferencesPort
  ollama?: OllamaProbe | undefined
}

export function routeProviderSection(
  router: AppRouter,
  parts: ProviderRouteParts,
  windows: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  settingsChanged: (() => void) | undefined
): Disposable[] {
  return [
    routeProviders(router, parts.providers, windows, scopeOf, parts.policy, parts.preferences, settingsChanged),
    routeOllama(router, parts.ollama)
  ]
}
