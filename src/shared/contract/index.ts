/** Der ganze Vertrag zwischen Oberfläche und Hauptprozess, je Bereich. */
import type { HostInfo } from '../host'
import type { Language } from '../i18n'
import { accounts } from './accounts'
import { agentAccess } from './agent-access'
import { agentDoor } from './agent-door'
import { app } from './app'
import { browser } from './browser'
import { autopilot } from './autopilot'
import { autopilotProposals } from './autopilot-proposals'
import { workflowAssistant } from './workflow-assistant'
import { clientTokens } from './client-tokens'
import { clipboard } from './clipboard'
import { costs } from './costs'
import { entriesOf, type ApiOf } from './define'
import { corePluginsWithContract } from '../plugins/contracts'
import { contractOf, withPlugins } from '../plugins/registry'
import { environments } from './environments'
import { coreEvents } from './events'
import { events, type EventsApi } from './events/subscribe'
import { explorer } from './explorer'
import { extensionApi } from './extension-api'
import { extensionEvents } from './extension-events'
import { extensionHost } from './extension-host'
import { mcpEndpoint } from './mcp-endpoint'
import { environmentFile } from './environment-file'
import { minimapAgents } from './minimap-agents'
import { mcpProject } from './mcp-project'
import { newSession } from './new-session'
import { native } from './native'
import { ollama } from './ollama'
import { extensions } from './extensions'
import { preview } from './preview'
import { prompts } from './prompts'
import { cliCalls } from './cli-calls'
import { templateVariables } from './template-variables'
import { providers } from './providers'
import { outsideImport } from './outside-import'
import { recent } from './recent'
import { releases } from './releases'
import { sandbox } from './sandbox'
import { search } from './search'
import { sessions } from './sessions'
import { settings } from './settings'
import { setup } from './setup'
import { shell } from './shell'
import { projectMap } from './project-map'
import { terminal } from './terminal'
import { userExtensions } from './user-extensions'
import { view } from './view'
import { whiteboards } from './whiteboards'
import { workflow } from './workflow'
import { workflowRuns } from './workflow-runs'
import { workflowImport } from './workflow-import'
import { workflows } from './workflows'
import { workContexts } from './work-contexts'
import { workContextSources } from './work-context-sources'
import { workContextDerivations } from './work-context-derivations'
import { workContextContinuations } from './work-context-continuations'
import { workContextEvents } from './work-context-events'
import { workContextMcp } from './work-context-mcp'
import { workContextExchange } from './work-context-exchange'
import { workContextDeletion } from './work-context-deletion'

const coreContract = {
  browser,
  events,
  extensions,
  extensionApi,
  extensionEvents,
  extensionHost,
  userExtensions,
  app,
  environments,
  sessions,
  native,
  ollama,
  providers,
  accounts,
  newSession,
  terminal,
  shell,
  explorer,
  preview,
  prompts,
  cliCalls,
  templateVariables,
  search,
  workflowAssistant,
  clipboard,
  costs,
  workflow,
  workflows,
  workflowRuns,
  workflowImport,
  sandbox,
  setup,
  mcpEndpoint,
  environmentFile,
  mcpProject,
  settings,
  projectMap,
  autopilot,
  autopilotProposals,
  outsideImport,
  recent,
  releases,
  view,
  whiteboards,
  agentAccess,
  agentDoor,
  clientTokens,
  minimapAgents,
  workContexts,
  workContextSources,
  workContextDerivations,
  workContextContinuations,
  workContextEvents,
  workContextMcp,
  workContextExchange,
  workContextDeletion
}

/** Der Vertrag: der Kern und die Bereiche der Kern-Erweiterungen (erweiterungen/03); ein Name beider scheitert beim Übersetzen. */
export const contract = withPlugins(coreContract, contractOf(corePluginsWithContract))

/** Jeder Eintrag des Vertrags, flach, mit den Ereignissen des Katalogs (`./events`, erweiterungen/14). */
export const contractEntries = [...entriesOf(contract), ...coreEvents]

/**
 * Je Bereich des Vertrags seine API. `events` ist keine Liste von `on…`: Die
 * Ereignisse des Katalogs abonniert ein Client mit `events.on(name, handler)`.
 */
export type ContractApi = { readonly [K in Exclude<keyof typeof contract, 'events'>]: ApiOf<(typeof contract)[K]> } & {
  readonly events: EventsApi
}

/**
 * Was das Preload-Skript der Oberfläche unter `window.minimap` anbietet: je
 * Bereich des Vertrags seine API (`ApiOf`), gebaut von `createApi` (`./client`)
 * aus einem Transport, dazu `pathOfFile`. Nichts hier je Eintrag: Ein neuer
 * Eintrag im Vertrag erscheint von selbst.
 */
export type MinimapApi = ContractApi & {
  /** Das System, auf dem die App läuft. Steht beim Laden fest. */
  readonly host: HostInfo
  /** Die Sprache beim Laden des Fensters. Spätere Wechsel kommen über `app.onLanguageChanged`. */
  readonly language: Language
  /**
   * Wohin der Fehler eines Abonnenten eines Ereignisses geht. Ohne Angabe in
   * die Konsole des Preload-Skripts, die die Oberfläche nicht sieht.
   */
  onListenerError(handler: (error: unknown) => void): void
  /**
   * Der Pfad einer Datei, die aus dem System ins Fenster gezogen wurde. Leer,
   * wenn sie nicht aus dem Dateisystem kommt.
   */
  pathOfFile(file: File): string
}
