/**
 * Haupt-Teil der Interaktionsseiten (agent-driven-interactions, wie die Inbox in erweiterungen/08; vorher im
 * Zusammenbau): `provides` baut Controller, Gateway, Vorbereitung je Lauf und den App-Rahmen mit seinem
 * Browser-Host, `routes` meldet den Bereich `interactions` an, `contributes` gibt dem Kern die Vorbereitung eines
 * Laufs für den MCP-Server `minimap-interactions` und die Frage, ob eine Seite ein Gast ist. Abgeschaltet endet all
 * das mit dem Bereich der Erweiterung: Kein Lauf bekommt den Server, kein Gast bleibt offen; der Speicher in den
 * App-Daten bleibt, wie er ist.
 */
import type { SystemHost } from '../../../host'
import { messages } from '../../../../shared/i18n/current'
import { interactionsWithContract } from '../../../../shared/plugins/interactions/contract'
import type { AppFiles } from '../../../host'
import type { ConnectionScopes } from '../../../page/connection-scope'
import type { InteractionProfile } from '../../../ports/interaction-profile'
import type { StudioProfile } from '../../../ports/studio-profile'
import type { HostPlatform } from '../../../ports/host-platform'
import type { Logger } from '../../../ports/logger'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { EnvironmentOpener } from '../../../environment'
import { createTemplateLibrary, interactionAccessOf } from '../../../interaction-mcp'
import { pathPlatformFor, sameFolder } from '../../../../shared/path-containment'
import {
  createDocumentAdoption,
  createInteractionHandover,
  createWorkflowDecisions,
  createManualLinks,
  createStyleRules,
  createReportFollowUp,
  createArchitectureOrder,
  createVersionHistory
} from '../../../interaction-frame'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { Settings } from '../../../settings'
import { routeInteractionAccess } from '../../routes/interaction-access'
import { routeInteractionLinks } from '../../routes/interaction-links'
import { routeInteractionPins } from '../../routes/interaction-pins'
import { routeInteractionLibrary } from '../../routes/interaction-library'
import { routeInteractionHandover } from '../../routes/interaction-handover'
import { routeInteractionReport } from '../../routes/interaction-report'
import { routeInteractionArchitecture } from '../../routes/interaction-architecture'
import { routeInteractionExport } from '../../routes/interaction-export'
import { interactionExportOf } from './export'
import type { PluginContributions } from '../contributions'
import { releasedGrants } from './handover'
import { routeInteractions } from '../../routes/interactions'
import { routeStudioExchange } from '../../routes/studio-exchange'
import { routeStyleRules } from '../../routes/style-rules'
import type { CoreFields } from '../core-fields'
import type { CoreContext } from '../core-context'
import { defineMainPlugin, type PluginScope } from '../define'
import { composeInteractions, placesOf, type InteractionPorts } from './parts'
import { studioExchangeOf } from './studio-exchange'

/** Was der Teil aus dem Zusammenbau braucht; `routeAll` prüft beim Übersetzen, dass `RouteDependencies` es hat. */
interface InteractionParts {
  ports: InteractionPorts
  platform: Pick<HostPlatform, 'id'>
  /** Die Dateien der Erweiterung im Profil (`Profile.interactions`). */
  interactionProfile: InteractionProfile
  /** Die Zuordnung Prototyp → Session des Studios (Ticket 20). */
  studioProfile: Pick<StudioProfile, 'assignments'>
  appFiles: AppFiles
  log: Logger
  registry: WindowRegistry
  opener: Pick<EnvironmentOpener, 'recentEnvironments'>
  worktrees: { rootsOf(environmentPath: string): readonly string[] }
  scopes: Pick<ConnectionScopes, 'scopeOf'>
  /** Die globale Vorgabe `interactionsDefault` (Ticket 10) und der Skill `interactionsSkill` (Ticket 14). */
  settings: Pick<Settings, 'get' | 'onSet'>
  /**
   * Die Dateien der Umgebung: Lesen und Schreiben der Spezifikation bei der Übernahme (Ticket 16); Ordner und
   * Dateien der Kopie ins Studio anlegen und den Stand eines Prototyps lesen (Ticket 20); Teamvorlagen unter
   * `.minimap/templates/` auflisten, lesen und nach der Bereinigungsvorschau anlegen (Ticket 23).
   */
  files: Pick<EnvironmentFiles, 'readText' | 'update' | 'makeFolder' | 'createExclusive' | 'remove' | 'list'>
  /** Die Übergabe über die Inbox (Ticket 21): ein Beitrag der Erweiterung Inbox, abgeschaltet keiner. */
  contributions?: Pick<PluginContributions, 'handoverInbox' | 'decisionWaits'> | undefined
  /** Der Speicherdialog des Exports (Ticket 24). */
  system?: { dialog: Pick<SystemHost['dialog'], 'chooseSaveFile'> } | undefined
}

/**
 * Die Ereignisse der Interaktionsseiten im Katalog, ohne Nutzlast (architecture/135, statt der Kanäle `*.changed`):
 * Jedes Fenster liest seinen Stand selbst neu. Abgeschaltet meldet die Erweiterung nichts.
 */
function noticesOf(scope: PluginScope<typeof interactionsWithContract>) {
  return {
    questions: () => void scope.publish('interactions.changed', {}),
    access: () => void scope.publish('interactions.access-changed', {}),
    library: () => void scope.publish('interactions.library-changed', {}),
    links: () => void scope.publish('interactions.links-changed', {}),
    pins: () => void scope.publish('interactions.pins-changed', {})
  }
}

/** Baut die Dienste; was sie besitzen, endet mit dem Bereich der Erweiterung (`scope.own`). */
function provideInteractions(parts: InteractionParts, scope: PluginScope<typeof interactionsWithContract>) {
  const { own } = scope
  const notify = noticesOf(scope)
  const globalDefault = () => parts.settings.get('interactionsDefault')
  // Eigene Vorlagen (Ticket 23): persönlich und je Projekt in den App-Daten, Team im Repository; jedes Lesen prüft.
  const pathPlatform = pathPlatformFor(parts.platform.id)
  const library = createTemplateLibrary({
    stored: parts.interactionProfile.templates,
    files: parts.files,
    sameEnvironment: (stored, asked) => sameFolder(stored, asked, pathPlatform)
  })
  const composed = composeInteractions(
    { ...parts.ports, platform: parts.platform },
    {
      profile: parts.interactionProfile,
      appFiles: parts.appFiles,
      log: parts.log,
      own,
      places: () => placesOf(parts),
      globalDefault,
      skill: () => parts.settings.get('interactionsSkill'),
      library
    }
  )
  const frame = composed.frame({ scopeOf: parts.scopes.scopeOf, changed: notify.questions })
  // Wahl je Umgebung oder Vorgabe geändert: Jedes Fenster liest seinen Stand neu (Ticket 10); offene Aufrufe einer
  // Umgebung, die jetzt aus ist, enden (R8).
  const changed = () => {
    composed.gateway.recheck()
    notify.access()
  }
  const unlisten = parts.settings.onSet((key) => {
    if (key === 'interactionsDefault') changed()
  })
  own({ dispose: unlisten })
  // Eine neue Definition eines Agenten (Ticket 59) erscheint im Katalog „Komponenten“ jedes Fensters (Ticket 60).
  const unsaved = composed.components.onSaved(notify.library)
  own({ dispose: () => void unsaved() })
  const access = interactionAccessOf(composed.settings, { available: !!composed.launch, globalDefault, changed })
  // Die Übernahme in die Spezifikation schreibt nur nach Bestätigung im Rahmen (Ticket 16).
  const adoption = createDocumentAdoption({
    files: parts.files,
    words: () => messages().interactions.adoption.record,
    styleWords: () => messages().interactions.styleChecks.rules,
    reportWords: () => messages().interactions.report.record,
    // Ticket 53: ADR-Entwurf gegen den Modellstand der Architekturseite, je Vorschau und Schreiben gelesen.
    adrWords: () => messages().interactions.adr.record,
    interactionOf: (id) => composed.controller.book().interactions[id]
  })
  // Versionshistorie (Ticket 17): Liste und Vergleich lesen, Wiederherstellen schreibt über den Controller.
  const history = createVersionHistory(composed.controller)
  const exchange = studioExchangeOf(parts, composed)
  // Designregeln einer Stilauswahl ins Studio (Ticket 48), nur nach Vorschau; ins Projekt über `adoption`.
  const rules = createStyleRules({ studio: exchange, words: () => messages().interactions.styleChecks.rules })
  // Verknüpfungen von Hand mit Feature und Ticket (Ticket 19): nur in den App-Daten, nie im Projekt.
  const links = createManualLinks(parts.interactionProfile.links)
  const linksChanged = notify.links
  // Angeheftet (Ticket 23): Eine gelöste geschlossene Frage verschwindet aus der Liste, darum liest jedes Fenster
  // auch seine Fragen neu.
  const pinsChanged = () => {
    notify.pins()
    notify.questions()
  }
  // Übergabe an einen Agenten der Inbox (Ticket 21): Empfänger und Nachricht über den Beitrag der Inbox.
  const handover = createInteractionHandover({
    controller: composed.controller,
    inbox: () => parts.contributions?.handoverInbox(),
    released: (interaction) => releasedGrants(composed, interaction),
    release: (interaction) => composed.live.release(interaction, []),
    words: () => ({
      notice: messages().interactions.handover.notice,
      headings: messages().agentMessages.handoffHeadings
    })
  })
  // Jedes Warten einer Session auf ihre Seite geht an den Behälter: die blockierende Frage eines Autopilot-Laufs (Q94).
  own({ dispose: composed.controller.onWait((wait) => parts.contributions?.decisionWaits(wait)) })
  // Vergleich und Folgeauftrag eines Berichts (Ticket 31): schreibt nur über die Übernahme, nach Bestätigung.
  const followUp = createReportFollowUp({ adoption, controller: composed.controller, now: Date.now })
  // Architekturprüfung und Auftrag (Ticket 52): liest kein Projekt; ohne freigegebene Kopie bleibt jeder Beleg ungeprüft.
  const architecture = createArchitectureOrder({ controller: composed.controller, now: Date.now })
  // Export einer gemerkten Fassung (Ticket 24): schreibt nur nach dem Speicherdialog, atomar.
  const exporter = interactionExportOf(parts, composed)
  return {
    ...composed,
    library,
    notify,
    frame,
    access,
    adoption,
    history,
    exchange,
    links,
    linksChanged,
    pinsChanged,
    handover,
    followUp,
    architecture,
    rules,
    exporter,
    workflowDecisions: createWorkflowDecisions({ interactionsOf: (id) => composed.controller.interactionsOf(id) })
  }
}

export const interactionsMain = defineMainPlugin(interactionsWithContract, {
  fields: {
    ports: {
      canonicalPath: true,
      interactionsTool: true,
      interactionGuests: true,
      interactionPackages: true,
      interactionSnapshots: true,
      interactionFileCopies: true,
      networkTransport: true,
      interactionExportRenderer: true,
      interactionExportFiles: true
    },
    platform: { id: true },
    interactionProfile: true,
    studioProfile: { assignments: true },
    appFiles: true,
    log: true,
    registry: true,
    opener: { recentEnvironments: true },
    worktrees: { rootsOf: true },
    scopes: { scopeOf: true },
    settings: { get: true, onSet: true },
    files: { readText: true, update: true, makeFolder: true, createExclusive: true, remove: true, list: true },
    contributions: { handoverInbox: true, decisionWaits: true },
    system: { dialog: { chooseSaveFile: true } }
  } satisfies CoreFields<InteractionParts>,
  provides: (context: CoreContext<InteractionParts, Record<never, never>, typeof interactionsWithContract>) =>
    provideInteractions(context.core, context),
  routes: (router, { core }, { provided }) => ({
    interactions: routeInteractions(router, {
      ...core,
      interactionFrame: provided.frame,
      adoption: provided.adoption,
      history: provided.history,
      reviseModel: (id, model, expected) => provided.controller.reviseModel(id, model, expected),
      interactionOf: (id) => provided.controller.book().interactions[id]
    }),
    studioExchange: routeStudioExchange(router, {
      ...core,
      exchange: provided.exchange,
      interactionOf: (id) => provided.controller.book().interactions[id]
    }),
    styleRules: routeStyleRules(router, {
      ...core,
      rules: provided.rules,
      interactionOf: (id) => provided.controller.book().interactions[id]
    }),
    interactionAccess: routeInteractionAccess(router, {
      ...core,
      access: provided.access,
      fileGrants: provided.fileGrants,
      networkGrants: provided.networkGrants,
      interactionOf: (id) => provided.controller.book().interactions[id]
    }),
    interactionHandover: routeInteractionHandover(router, {
      ...core,
      handover: provided.handover,
      frame: provided.frame,
      interactionOf: (id) => provided.controller.book().interactions[id]
    }),
    interactionReport: routeInteractionReport(router, {
      ...core,
      followUp: provided.followUp,
      frame: provided.frame,
      interactionOf: (id) => provided.controller.book().interactions[id]
    }),
    interactionArchitecture: routeInteractionArchitecture(router, {
      ...core,
      order: provided.architecture,
      frame: provided.frame,
      interactionOf: (id) => provided.controller.book().interactions[id]
    }),
    interactionExport: routeInteractionExport(router, {
      ...core,
      exporter: provided.exporter,
      interactionOf: (id) => provided.controller.book().interactions[id]
    }),
    interactionLinks: routeInteractionLinks(router, {
      ...core,
      links: provided.links,
      interactions: () => Object.values(provided.controller.book().interactions),
      changed: provided.linksChanged
    }),
    interactionPins: routeInteractionPins(router, {
      ...core,
      pins: provided.pins,
      interactions: () => Object.values(provided.controller.book().interactions),
      changed: provided.pinsChanged
    }),
    interactionLibrary: routeInteractionLibrary(router, {
      ...core,
      library: provided.library,
      components: provided.components,
      interactionOf: (id) => provided.controller.book().interactions[id],
      changed: provided.notify.library
    })
  }),
  contributes: {
    interactionLaunch: ({ provided }, run) => provided.launch?.prepare(run) ?? Promise.resolve(undefined),
    interactionSessions: ({ provided }) => provided.launch?.sessions,
    isGuest: ({ provided }, page) => provided.frame.isGuest(page),
    // Wartende Workflow-Zweige lesen benannte Entscheidungen, nie den Speicher (Ticket 22).
    workflowDecisions: ({ provided }) => provided.workflowDecisions,
    // Vor dem Abschalten fragen, solange eine Session über das Gateway verbunden ist (wie die Inbox mit ihren Turns);
    // nicht beim Beenden: Dort fragt der Kern schon nach den laufenden Sessions selbst.
    switchOffWork: ({ provided }) => provided.gateway.live(),
    closing: (_own, count) => messages().interactions.closing(count)
  }
})
