/**
 * Die Dienste der Interaktionsseiten (agent-driven-interactions/04), gebaut im Haupt-Teil der Erweiterung: der
 * Controller v1 über dem Speicher aus 06, das Gateway und die Vorbereitung je Lauf aus 02 für den nativen
 * Claude-Adapter, und der App-Rahmen mit dem eigenen Browser-Host aus 03. Die Aktivierung je Umgebung bleibt aus,
 * bis der Nutzer sie einschaltet (Q75; die Einstellung folgt mit Ticket 10).
 */
import { randomBytes, randomUUID } from 'node:crypto'
import type { AbsolutePath } from '../../../../shared/brands'
import { interactions } from '../../../../shared/contract/interactions'
import type { GuestProposal } from '../../../../shared/interactions/guest-bridge'
import * as v from 'valibot'
import { interactionEventIdSchema, interactionIdSchema } from '../../../../shared/interactions/ids'
import { pathPlatformFor, sameFolder } from '../../../../shared/path-containment'
import type { AppFiles } from '../../../host'
import { createInteractionFrame, type InteractionFrame } from '../../../interaction-frame'
import {
  createInteractionGateway,
  createInteractionLaunch,
  createInteractionSettings,
  createStoredController,
  environmentOfRun,
  type RunPlaces,
  type StoredController
} from '../../../interaction-mcp'
import type { ScopeOf } from '../../../page/connection-scope'
import type { Broadcast } from '../../../page/publish'
import type { AppData } from '../../../ports/app-data'
import type { BrowserHost } from '../../../ports/browser-host'
import type { HostPlatform } from '../../../ports/host-platform'
import type { InteractionPackages } from '../../../ports/interaction-packages'
import type { InteractionStore } from '../../../ports/interaction-store'
import type { Logger } from '../../../ports/logger'
import type { WindowConnection } from '../../../ports/connection'
import type { LocalToolHost } from '../../../ports/studio-tool'
import type { PluginScope } from '../define'

/**
 * Die Ports der Interaktionsseiten: Nur sie braucht sie, darum stehen sie im Bündel der Erweiterungen
 * (`AppParts.pluginPorts`, erweiterungen/05).
 */
export interface InteractionPorts {
  /**
   * Der Speicher der Interaktionen in den App-Daten (`APP_FILES.interactions`);
   * `sameEnvironment` findet den Eintrag einer Umgebung in jeder Schreibung.
   */
  interactionStore(appData: AppData, sameEnvironment: (stored: string, asked: string) => boolean): InteractionStore
  /** Der Pfad in kanonischer Form (realpath), ohne ihn `undefined`; das Gateway vergleicht Ordner so. */
  canonicalPath(path: string): Promise<string | undefined>
  /** Pipe und Dateien für `--mcp-config` des Servers `minimap-interactions`; ohne bleibt die Fähigkeit aus. */
  interactionsTool?(appFiles: AppFiles): LocalToolHost
  /** Der Browser-Host der Interaktionsseiten (Policy aus 03); `proposals` bekommt, was ein Gast vorschlägt. */
  interactionGuests?(
    log: Pick<Logger, 'error'>,
    proposals: (instance: string, proposal: GuestProposal) => void
  ): BrowserHost
  /** Die unveränderlichen Stände der Pakete in den App-Daten; ohne öffnet kein Gast. */
  interactionPackages?(appFiles: AppFiles): InteractionPackages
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
    appData,
    appFiles,
    log,
    own,
    places
  }: {
    appData: AppData
    appFiles: AppFiles
    log: Logger
    own: Own
    /** Die Umgebungen und ihre Worktrees; erst beim Start eines Laufs gefragt. */
    places: () => RunPlaces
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
      parts.interactionStore(appData, (stored, asked) => sameFolder(stored, asked, platform))
    )
  )
  const settings = createInteractionSettings(appData, log, platform)
  const host = parts.interactionsTool?.(appFiles)
  // Endet die Erweiterung, verliert jeder Lauf seinen Grant (`dispose`).
  const gateway = own(
    createInteractionGateway({
      now: Date.now,
      token: () => randomBytes(32).toString('base64url'),
      platform,
      canonical: (path) => parts.canonicalPath(path),
      controller
    })
  )
  const launch =
    host &&
    own(
      createInteractionLaunch({
        environmentOf: (cwd) => environmentOfRun(cwd, places(), platform),
        enabled: settings.enabled,
        host,
        gateway,
        principal: 'claude',
        log
      })
    )
  /** Der App-Rahmen mit den Bereichen der Fenster und dem Senden an alle Fenster. */
  function frame({ scopeOf, broadcast }: Pick<FrameSources, 'scopeOf' | 'broadcast'>): InteractionFrame {
    const packages = parts.interactionPackages?.(appFiles)
    return composeInteractionFrame({ parts, controller, log, own, packages, scopeOf, broadcast })
  }
  return { controller, gateway, launch, frame }
}

interface FrameSources {
  parts: InteractionPorts
  controller: StoredController
  log: Logger
  scopeOf: ScopeOf
  own: Own
  broadcast: Broadcast
  packages: InteractionPackages | undefined
}

/** So lange sammelt der Zusammenbau Änderungen, bevor er `interactions.changed` sendet. */
export const CHANGE_BATCH_MS = 100

/**
 * Der App-Rahmen mit seinem Browser-Host. Ein Fenster, das endet, nimmt seine
 * Gäste mit. Änderungen gehen gesammelt, höchstens einmal je `CHANGE_BATCH_MS`,
 * als `interactions.changed` ohne Pfad an alle Fenster: Jedes liest seine Fragen
 * selbst, und kein Fenster erfährt, welche andere Umgebung sich änderte.
 */
function composeInteractionFrame(sources: FrameSources): InteractionFrame {
  const { parts, controller, log, scopeOf, own, broadcast, packages } = sources
  // Vorschläge kommen erst, wenn ein Gast lädt, also nach dem Anlegen des Rahmens.
  const host = parts.interactionGuests?.(log, (instance, proposal) => frame.propose(instance, proposal))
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
      newInstance: () => fresh('g'),
      opened: track
    })
  )
  let batch: ReturnType<typeof setTimeout> | undefined
  own(
    frame.onChange(() => {
      batch ??= setTimeout(() => {
        batch = undefined
        broadcast(interactions.changed, {})
      }, CHANGE_BATCH_MS)
    })
  )
  own({ dispose: () => clearTimeout(batch) })
  return frame
}
