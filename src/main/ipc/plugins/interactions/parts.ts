/**
 * Die Dienste der Interaktionsseiten (agent-driven-interactions/04), gebaut im Haupt-Teil der Erweiterung: der
 * Controller v1 über dem Speicher aus 06, das Gateway und die Vorbereitung je Lauf aus 02 für den nativen
 * Claude-Adapter, und der App-Rahmen mit dem eigenen Browser-Host aus 03. Die Aktivierung je Umgebung bleibt aus,
 * bis der Nutzer sie einschaltet: je Umgebung oder als Vorgabe für alle (Q75, Q92, Ticket 10).
 */
import { randomBytes, randomUUID } from 'node:crypto'
import type { AbsolutePath } from '../../../../shared/brands'
import type { GuestProposal } from '../../../../shared/interactions/guest-bridge'
import type { SavedGuestState } from '../../../../shared/interactions/guest-checkpoint'
import * as v from 'valibot'
import { interactionEventIdSchema, interactionIdSchema } from '../../../../shared/interactions/ids'
import { pathPlatformFor, sameFolder } from '../../../../shared/path-containment'
import type { AppFiles } from '../../../host'
import {
  createFileGrants,
  createGuestCopies,
  createInteractionFrame,
  createInteractionPins,
  createLiveGrants,
  createNetworkGrants,
  type InteractionFrame,
  type InteractionPins,
  type LiveGrants,
  type NetworkGrants
} from '../../../interaction-frame'
import {
  followDeliveries,
  createInteractionGateway,
  createInteractionLaunch,
  createInteractionSettings,
  createPublication,
  repeatsInController,
  createCatalog,
  createComponentLibrary,
  createComponents,
  createComponentUses,
  createDocs,
  createLiveState,
  createStoredController,
  environmentOfRun,
  type Publication,
  type RunPlaces,
  type StoredController,
  type TemplateLibrary
} from '../../../interaction-mcp'
import type { ScopeOf } from '../../../page/connection-scope'
import type { InteractionProfile } from '../../../ports/interaction-profile'
import type { BrowserHost } from '../../../ports/browser-host'
import type { HostPlatform } from '../../../ports/host-platform'
import type {
  FrozenSnapshots,
  GuestCopies,
  InteractionFileCopies,
  InteractionPackages,
  PackageDrafts
} from '../../../ports/interaction-packages'
import { NO_REACH } from '../../../ports/interaction-reach'
import type { ExportFiles, ExportRenderer } from '../../../ports/interaction-export'
import type { Logger } from '../../../ports/logger'
import type { WindowConnection } from '../../../ports/connection'
import type { LocalToolHost } from '../../../ports/studio-tool'
import type { NetworkTransport } from '../../../ports/network-transport'
import type { PluginScope } from '../define'

/**
 * Die Ports der Interaktionsseiten: Nur sie braucht sie, darum stehen sie im Bündel der Erweiterungen
 * (`AppParts.pluginPorts`, erweiterungen/05).
 */
export interface InteractionPorts {
  /** Der Pfad in kanonischer Form (realpath), ohne ihn `undefined`; das Gateway vergleicht Ordner so. */
  canonicalPath(path: string): Promise<string | undefined>
  /** Pipe und Dateien für `--mcp-config` des Servers `minimap-interactions`; ohne bleibt die Fähigkeit aus. */
  interactionsTool?(appFiles: AppFiles): LocalToolHost
  /**
   * Der Browser-Host der Interaktionsseiten (Policy aus 03); `proposals` bekommt, was ein Gast vorschlägt,
   * `copies` liefert die freigegebenen Dateikopien je Gast (Ticket 10).
   */
  interactionGuests?(
    log: Pick<Logger, 'error'>,
    proposals: (instance: string, proposal: GuestProposal) => void,
    copies?: GuestCopies,
    /** Der Checkpoint, den ein neuer Gast zurückbekommt (Ticket 09). */
    restored?: (instance: string) => SavedGuestState | undefined,
    /** Die Antworten der freigegebenen Netzaufrufe je Gast (Ticket 35). */
    network?: Pick<NetworkGrants, 'of' | 'released'>
  ): BrowserHost
  /**
   * Die unveränderlichen Stände der Pakete in den App-Daten mit den Entwürfen der Veröffentlichung (Ticket 12);
   * ohne öffnet kein Gast und prüft keine Veröffentlichung.
   */
  interactionPackages?(appFiles: AppFiles): InteractionPackages & PackageDrafts
  /** Die eingefrorenen Stände nur lesen, für die Kopie einer Fassung ins Studio (Ticket 20); ohne geht keine. */
  interactionSnapshots?(appFiles: AppFiles): FrozenSnapshots
  /** Geprüfte Dateikopien je Gast in den App-Daten (Ticket 10); ohne bekommt keine Seite Dateien. */
  interactionFileCopies?(appFiles: AppFiles): InteractionFileCopies
  /**
   * Der Transport der freigegebenen Netzaufrufe (Ticket 35); ohne vermittelt der Host keinen, und der Rahmen zeigt
   * keine Netzanfragen. Eine echte Umsetzung fehlt noch, Tests nutzen einen simulierten Transport.
   */
  networkTransport?(): NetworkTransport
  /** PDF und PNG eines Exports (Ticket 24); ohne bietet der Export nur HTML und JSON an. */
  interactionExportRenderer?(): ExportRenderer
  /** Das atomare Schreiben der Zieldatei eines Exports (Ticket 24); ohne gibt es keinen Export. */
  interactionExportFiles?(): ExportFiles
}

type Own = PluginScope['own']

/** Eine Kennung nach `ID_PATTERN` aus einer zufälligen UUID, mit Vorsilbe. */
const fresh = (prefix: string): string => `${prefix}${randomUUID().replaceAll('-', '')}`

/** Woher die Umgebungen eines Laufs kommen: offene Fenster, die Liste der letzten und ihre Worktrees. */
interface PlaceSources {
  registry: { environmentPages(): readonly { environment: { path: AbsolutePath } }[] }
  opener: { recentEnvironments(): readonly { path: AbsolutePath }[] }
  worktrees: { rootsOf(environmentPath: string): readonly string[] }
}

/** Die Umgebungen, unter denen ein Lauf seine sucht (`environmentOfRun`). */
export const placesOf = ({ registry, opener, worktrees }: PlaceSources): RunPlaces => ({
  environments: [
    ...registry.environmentPages().map(({ environment }) => environment.path),
    ...opener.recentEnvironments().map(({ path }) => path)
  ],
  rootsOf: (environmentPath) => worktrees.rootsOf(environmentPath)
})

/** Controller, Gateway und Vorbereitung je Lauf; vor den Anbietern gebaut, weil der native Claude-Adapter sie braucht. */
export function composeInteractions(
  parts: InteractionPorts & { platform: Pick<HostPlatform, 'id'> },
  {
    profile,
    appFiles,
    log,
    own,
    places,
    globalDefault,
    skill,
    library
  }: {
    /** Die Dateien der Erweiterung im Profil (`Profile.interactions`). */
    profile: InteractionProfile
    appFiles: AppFiles
    log: Logger
    own: Own
    /** Die Umgebungen und ihre Worktrees; erst beim Start eines Laufs gefragt. */
    places: () => RunPlaces
    /** Die globale Vorgabe der Aktivierung (Einstellung `interactionsDefault`, Ticket 10); ohne aus. */
    globalDefault?: () => boolean
    /** Der Skill `minimap-interactions` (Einstellung `interactionsSkill`, Ticket 14); ohne aus. */
    skill?: () => boolean
    /** Die eigenen Vorlagen der Umgebungen (Ticket 23); ohne kennt der Katalog nur die der App. */
    library?: TemplateLibrary
  }
) {
  const platform = pathPlatformFor(parts.platform.id)
  const controller = own(
    createStoredController(
      {
        now: Date.now,
        newId: () => v.parse(interactionIdSchema, fresh('i')),
        newEventId: () => v.parse(interactionEventIdSchema, fresh('e'))
      },
      profile.questions((stored, asked) => sameFolder(stored, asked, platform))
    )
  )
  // Zustellung wiederaufnehmen (08): ohne Push und ohne Erlaubnis zum Start bleibt ein Auftrag ausstehend; mit
  // `NO_REACH` hört sie darum gar nicht erst zu.
  const following = followDeliveries({
    deliveries: (id) => controller.deliveries(id),
    reach: NO_REACH,
    log,
    onChange: (listener) => controller.onChange((interaction) => listener(interaction.owner.environmentId))
  })
  own({ dispose: following })
  // Ein Stand der Pakete je Erweiterung: Veröffentlichung und Rahmen teilen ihn, damit ein Öffnen auf das Binden
  // einer geprüften Fassung wartet (Ticket 12). Reste eines früheren Laufs gehen beim Start weg.
  const packages = parts.interactionPackages?.(appFiles)
  void packages?.sweep(Date.now()).catch((error: unknown) => log.error('Interaktionspakete aufräumen', error))
  const publication =
    packages && createPublication({ controller, drafts: packages, repeats: repeatsInController(controller) })
  const settings = createInteractionSettings(profile.settings, globalDefault)
  const host = parts.interactionsTool?.(appFiles)
  // Eigene Komponenten (Ticket 59): je Umgebung in den App-Daten, nur über define_component geschrieben.
  const components = createComponentLibrary({
    stored: profile.components,
    sameEnvironment: (stored, asked) => sameFolder(stored, asked, platform)
  })
  // Live-Freigaben einzelner Felder nur im Speicher (Ticket 18): get_state liest sie, der Rahmen setzt sie.
  const live = createLiveGrants()
  // Endet die Erweiterung, verliert jeder Lauf seinen Grant (`dispose`).
  const gateway = own(
    createInteractionGateway({
      // Ausschalten wirkt auch auf laufende Läufe (Ticket 10); `settings` steht schon oben.
      enabled: (environmentId) => settings.enabled(environmentId),
      now: Date.now,
      token: () => randomBytes(32).toString('base64url'),
      platform,
      canonical: (path) => parts.canonicalPath(path),
      // Doku (Ticket 14), eigene Komponenten (Ticket 59) und Katalog (Ticket 13) stehen vorn; Custom-Seiten gehen erst durch die
      // Veröffentlichungsprüfung (Ticket 12).
      controller: createLiveState({
        controller: createDocs({
          controller: createComponents({
            // Verwendungen eigener Komponenten (Ticket 60) bekommen ihre Definition hinter dem Katalog, damit auch
            // create_from_template und update_interaction sie durchlaufen.
            controller: createCatalog({
              controller: createComponentUses({ controller: publication ?? controller, library: components }),
              library
            }),
            library: components
          })
        }),
        live,
        interactionOf: (id) => controller.book().interactions[id]
      })
    })
  )
  const launch =
    host &&
    own(
      createInteractionLaunch({
        environmentOf: (cwd) => environmentOfRun(cwd, places(), platform),
        enabled: settings.enabled,
        ...(skill && { skill }),
        host,
        gateway,
        principal: 'claude',
        sessionFiles: profile.sessions,
        log
      })
    )
  // Freigaben für Dateikopien stehen nur im Speicher: Ein Neustart beginnt ohne (Ticket 10).
  const fileCopies = parts.interactionFileCopies?.(appFiles)
  const fileGrants = fileCopies && createFileGrants(fileCopies)
  // Freigaben und letzter Stand der Netzaufrufe ebenso nur im Speicher (Ticket 35).
  const transport = parts.networkTransport?.()
  const networkGrants = transport && createNetworkGrants(transport)
  // Angeheftete Favoriten und Werkzeuge (Ticket 23): bleiben auch geschlossen in der Liste des Rahmens.
  const pins = createInteractionPins(profile.pins)
  /** Der App-Rahmen mit den Bereichen der Fenster; `changed` meldet `interactions.changed`. */
  function frame({ scopeOf, changed }: Pick<FrameSources, 'scopeOf' | 'changed'>): InteractionFrame {
    const copies = fileCopies && fileGrants && createGuestCopies(fileCopies, fileGrants)
    return composeInteractionFrame({
      parts,
      controller,
      log,
      own,
      packages,
      copies,
      networkGrants,
      scopeOf,
      changed,
      publication,
      live,
      pins
    })
  }
  return {
    controller,
    gateway,
    launch,
    frame,
    settings,
    fileGrants,
    networkGrants,
    publication,
    live,
    pins,
    components
  }
}

interface FrameSources {
  parts: InteractionPorts
  controller: StoredController
  log: Logger
  scopeOf: ScopeOf
  own: Own
  /** Meldet `interactions.changed` (ein Ereignis des Katalogs, gesendet vom Haupt-Teil). */
  changed(): void
  packages: InteractionPackages | undefined
  /** Die Dateikopien je Gast (Ticket 10). */
  copies?: ReturnType<typeof createGuestCopies> | undefined
  /** Die Veröffentlichungsprüfung (Ticket 12): ihr Fortschritt steht an der Frage. */
  publication?: Publication | undefined
  /** Freigaben und Antworten der Netzaufrufe (Ticket 35). */
  networkGrants?: NetworkGrants | undefined
  /** Die Live-Freigaben einzelner Felder (Ticket 18). */
  live?: LiveGrants | undefined
  /** Die angehefteten Interaktionen (Ticket 23). */
  pins?: InteractionPins | undefined
}

type GuestProvision = Pick<NonNullable<FrameSources['copies']>, 'provide' | 'released'>

/** Was ein neuer Gast vor dem Laden bekommt: Dateikopien (Ticket 10) und Antworten der Netzaufrufe (Ticket 35). */
function guestProvisions(...provisions: (GuestProvision | undefined)[]): GuestProvision | undefined {
  const present = provisions.filter((provision) => provision !== undefined)
  if (present.length === 0) return undefined
  return {
    provide: async (interaction, instance) => {
      await Promise.all(present.map((provision) => provision.provide(interaction, instance)))
    },
    released: (instance) => present.forEach((provision) => provision.released(instance))
  }
}

/** So lange sammelt der Zusammenbau Änderungen, bevor er `interactions.changed` meldet. */
export const CHANGE_BATCH_MS = 100

/**
 * Der App-Rahmen mit seinem Browser-Host. Ein Fenster, das endet, nimmt seine
 * Gäste mit. Änderungen gehen gesammelt, höchstens einmal je `CHANGE_BATCH_MS`,
 * als Ereignis `interactions.changed` ohne Pfad: Jedes Fenster liest seine Fragen
 * selbst, und kein Fenster erfährt, welche andere Umgebung sich änderte.
 */
function composeInteractionFrame(sources: FrameSources): InteractionFrame {
  const { parts, controller, log, scopeOf, own, packages, copies, networkGrants, publication, live, pins } = sources
  // Vorschläge kommen erst, wenn ein Gast lädt, also nach dem Anlegen des Rahmens.
  const host: BrowserHost | undefined = parts.interactionGuests?.(
    log,
    (instance, proposal) => frame.propose(instance, proposal),
    copies,
    (instance): SavedGuestState | undefined => frame.restoreOf(instance),
    networkGrants
  )
  const files = guestProvisions(copies, networkGrants)
  const tracked = new WeakSet<object>()
  const track = (owner: Pick<WindowConnection, 'id' | 'kind' | 'pageId' | 'isClosed'>) => {
    const scope = scopeOf(owner)
    if (tracked.has(scope)) return
    tracked.add(scope)
    scope.own({
      dispose: () =>
        void frame.closeScope(owner).catch((error: unknown) => log.error('Interaktionsgäste schließen', error))
    })
  }
  const frame = own(
    createInteractionFrame({
      controller,
      ...(host && { host }),
      ...(packages && { packages }),
      ...(files && { files }),
      ...(publication && { publication }),
      ...(live && { live }),
      ...(pins && { pinned: (id: string) => pins.has(id) }),
      newInstance: () => fresh('g'),
      opened: track
    })
  )
  let batch: ReturnType<typeof setTimeout> | undefined
  const changed = (): void => {
    batch ??= setTimeout(() => {
      batch = undefined
      sources.changed()
    }, CHANGE_BATCH_MS)
  }
  own(frame.onChange(changed))
  // Prüfung und Sperre einer neuen Fassung stehen im Kopf des Rahmens (Ticket 12).
  if (publication) own({ dispose: publication.onChange(changed) })
  own({ dispose: () => clearTimeout(batch) })
  return frame
}
