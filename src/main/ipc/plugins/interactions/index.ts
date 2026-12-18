/**
 * Haupt-Teil der Interaktionsseiten (agent-driven-interactions, wie die Inbox in erweiterungen/08; vorher im
 * Zusammenbau): `provides` baut Controller, Gateway, Vorbereitung je Lauf und den App-Rahmen mit seinem
 * Browser-Host, `routes` meldet den Bereich `interactions` an, `contributes` gibt dem Kern die Vorbereitung eines
 * Laufs für den MCP-Server `minimap-interactions` und die Frage, ob eine Seite ein Gast ist. Abgeschaltet endet all
 * das mit dem Bereich der Erweiterung: Kein Lauf bekommt den Server, kein Gast bleibt offen; der Speicher in den
 * App-Daten bleibt, wie er ist.
 */
import { messages } from '../../../../shared/i18n/current'
import { interactionsPlugin } from '../../../../shared/plugins/interactions'
import type { AppFiles } from '../../../host'
import type { ConnectionScopes } from '../../../page/connection-scope'
import { broadcaster } from '../../../page/publish'
import type { AppData } from '../../../ports/app-data'
import type { HostPlatform } from '../../../ports/host-platform'
import type { Logger } from '../../../ports/logger'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { EnvironmentOpener } from '../../../environment'
import { routeInteractions } from '../../routes/interactions'
import { defineMainPlugin, type PluginScope } from '../define'
import { composeInteractions, placesOf, type InteractionPorts } from './parts'

/** Was der Teil aus dem Zusammenbau braucht; `routeAll` prüft beim Übersetzen, dass `RouteDependencies` es hat. */
interface InteractionParts {
  ports: InteractionPorts
  platform: Pick<HostPlatform, 'id'>
  appData: AppData
  appFiles: AppFiles
  log: Logger
  registry: WindowRegistry
  opener: Pick<EnvironmentOpener, 'recentEnvironments'>
  worktrees: { rootsOf(environmentPath: string): readonly string[] }
  scopes: Pick<ConnectionScopes, 'scopeOf'>
}

/** Baut die Dienste; was sie besitzen, endet mit dem Bereich der Erweiterung (`scope.own`). */
function provideInteractions(parts: InteractionParts, { own }: PluginScope) {
  const { registry } = parts
  const core = composeInteractions(
    { ...parts.ports, platform: parts.platform },
    { appData: parts.appData, appFiles: parts.appFiles, log: parts.log, own, places: () => placesOf(parts) }
  )
  const frame = core.frame({ scopeOf: parts.scopes.scopeOf, broadcast: broadcaster(() => registry.pages()) })
  return { ...core, frame }
}

export const interactionsMain = defineMainPlugin(interactionsPlugin, {
  provides: (parts: InteractionParts, _used, scope) => provideInteractions(parts, scope),
  routes: (router, parts: InteractionParts, { provided }) => ({
    interactions: routeInteractions(router, { ...parts, interactionFrame: provided.frame })
  }),
  contributes: ({ provided: { launch, frame, gateway } }) => ({
    ...(launch && { interactionLaunch: (run) => launch.prepare(run) }),
    isGuest: (page) => frame.isGuest(page),
    // Vor dem Abschalten fragen, solange eine Session über das Gateway verbunden ist (wie die Inbox mit ihren Turns);
    // nicht beim Beenden: Dort fragt der Kern schon nach den laufenden Sessions selbst.
    switchOffWork: () => gateway.live(),
    closing: (count) => messages().interactions.closing(count)
  })
})
