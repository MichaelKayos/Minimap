/**
 * Die Routen der Anbieter für `routeAll`: Auswahl, Vorgaben und Richtlinie (`routeProviders`), dazu Zustand und
 * Modelle von Ollama (`routeOllama`, ollama-integration/09) und die Konten (`routeAccounts`, mehrere-konten/02).
 */
import type { ScopeOf } from '../../page/connection-scope'
import type { Disposable } from '../../ports/disposable'
import type { DialogHost } from '../../ports/host-dialog'
import type { OllamaProbe } from '../../ports/ollama-api'
import type { WindowRegistry } from '../../ports/window-registry'
import type { ProviderPolicy, ProviderPreferencesPort, ProviderRegistry } from '../../providers'
import type { NativeSessions } from '../../sessions'
import type { AppRouter } from '../sender'
import { routeAccounts, type Accounts } from './accounts'
import type { LoginRouteParts } from './login-terminals'
import { routeOllama } from './ollama'
import { routeProviders } from './providers'

interface ProviderRouteParts {
  providers: ProviderRegistry
  policy: ProviderPolicy
  preferences: ProviderPreferencesPort
  ollama?: OllamaProbe | undefined
  nativeSessions: Pick<NativeSessions, 'find'>
  accounts: Accounts
  pty: LoginRouteParts['pty']
  log: LoginRouteParts['log']
  terminals: LoginRouteParts['terminals']
  system: { dialog: Pick<DialogHost, 'chooseFolder'> }
}

export function routeProviderSection(
  router: AppRouter,
  parts: ProviderRouteParts,
  windows: Pick<WindowRegistry, 'environmentOf' | 'pages'>,
  scopeOf: ScopeOf,
  settingsChanged: (() => void) | undefined
): Disposable[] {
  return [
    routeProviders(router, parts.providers, windows, scopeOf, parts.policy, parts.preferences, settingsChanged),
    routeOllama(router, parts.ollama, parts.nativeSessions, windows),
    routeAccounts(router, parts.accounts, windows, parts.system.dialog, { ...parts, scopeOf })
  ]
}
