/**
 * Die ganze Agenten-API im Zusammenbau (agenten-zugriff/08): das Register der Zugriffe (Ticket 17,
 * `access-parts.ts`), die Client-Tokens fremder Clients (Ticket 15), die Erkennung der Aufrufer aus Tokens je Session
 * und Client-Tokens, und das Tor mit dem Server `minimap` (Ticket 14, `agent-api-parts.ts`).
 *
 * Ein widerrufenes Client-Token beendet jeden Zugriff seines Clients (`access.endAllOf`). Endet das Token einer
 * Session (die Session endet oder wechselt), endet kein Zugriff: Das Token gilt nicht mehr (`access-revoked`,
 * agenten-zugriff/11), und alle Sessions teilen bisher denselben Agenten (`SESSION_AGENT_ID`), sein Ende beendete
 * sonst die Zugriffe aller.
 *
 * Hinter dem Tor liegt auch die lokale Tür der CLI (Ticket 16, `agent-door-parts.ts`); sie endet mit der App.
 * `doorVariables` nennt ihre Adresse für die Sessions, die Minimap startet, neben ihrem Token je Session;
 * `agentDoor` ihren Zustand für die Einstellungen, jeden Wechsel bekommen alle Fenster.
 *
 * Das Journal der Erteilungen (agenten-zugriff/45) ist hier eines für das Register, die Einstellung und die Client-Tokens.
 *
 * Die gekoppelten Geräte von Remote Control (agenten-zugriff/59) hängen am selben Journal: Ohne es gilt keines.
 * Ebenso das Zertifikat, mit dem es startet (agenten-zugriff/63).
 *
 * Heraus gehen die Client-Tokens (für ihre Route, Ticket 15b, und den E2E-Einstieg), die Geräte und das Tor.
 */
import { createStateSource } from '../page/state-source'
import * as v from 'valibot'
import {
  clientTokenRowsIn,
  createCallerOf,
  operationsOfRun,
  createAccessRequests,
  createClientTokens,
  createDevices,
  createGrantJournal,
  createRemoteCertificate,
  createTokenDesk,
  holderId,
  holderNameOf,
  type AccessRequests,
  type AgentApiGate,
  type ClientTokens,
  type Devices,
  type OpensEnvironment,
  type RemoteCertificate,
  type SessionTokens
} from '../agent-api'
import type { McpEndpoint } from '../mcp-endpoint'
import type { AgentDoorHost } from '../ports/agent-api-door'
import { absolutePathSchema, type AbsolutePath } from '../../shared/brands'
import type { AutopilotProposals } from '../ports/autopilot-proposals'
import type { AgentDoorState } from '../../shared/agent-api/door-state'
import type { Disposable } from '../ports/disposable'
import type { Shutdown } from './lifecycle'
import type { EnvironmentOpener } from '../environment'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { ClientTokenFile } from '../ports/client-tokens'
import type { CertificateFile } from '../ports/certificate-file'
import type { DeviceFile } from '../ports/devices'
import type { GrantJournalFile } from '../ports/grant-journal'
import type { Logger } from '../ports/logger'
import type { WindowRegistry } from '../ports/window-registry'
import { publish } from '../page/publish'
import { clientTokens as clientTokensContract } from '../../shared/contract/client-tokens'
import { agentDoor as agentDoorContract } from '../../shared/contract/agent-door'
import { pathPlatformFor, sameFolder, samePath, type PathPlatform } from '../../shared/path-containment'
import { composeAccess } from './access-parts'
import { composeAgentApi, gateWhileOn, minimapSwitch } from './agent-api-parts'
import { composeAgentDoor } from './agent-door-parts'

type ShowParts = Parameters<typeof composeAgentApi>[0]['show']
type AccessSources = Omit<Parameters<typeof composeAccess>[0], 'nameOf' | 'clientsIn' | 'journal'> & {
  files: ShowParts['files'] & Pick<EnvironmentFiles, 'folderAt'>
}

interface AgentApiSources {
  feedback?: Parameters<typeof composeAgentApi>[0]['feedback']
  sessionReaders?: Parameters<typeof composeAgentApi>[0]['sessionReaders']
  endpoint: Pick<McpEndpoint, 'mount'>
  sessionTokens: Pick<SessionTokens, 'recognize' | 'ended'>
  clientTokenFile: ClientTokenFile
  /**
   * Die Dateien des Journals der Erteilungen (agenten-zugriff/45). Ohne Fenster (`minimap autopilot`) keine: Dort kann
   * niemand erteilen, und es schreibt nur der eine Kern des Profils.
   */
  grantJournalFile?: GrantJournalFile | undefined
  /** Der Bestand der gekoppelten Geräte (agenten-zugriff/59); er gilt nur mit dem Journal, darum ohne Fenster keiner. */
  deviceJournal?: import('../ports/device-journal').DeviceJournal | undefined
  deviceFile?: DeviceFile | undefined
  /** Meldet jedes geschlossene Fenster einer Umgebung: Was ein Gerät dort ansah, endet dann. */
  onWindowClosed(listener: () => void): () => void
  /** Der Fingerabdruck des bekannten Zertifikats von Remote Control (agenten-zugriff/63); ebenso. */
  certificateFile?: CertificateFile | undefined
  /** Der Pfad in kanonischer Form (`AppParts.canonicalPath`): So speichert auch das Fenster den Ordner eines Tokens. */
  canonicalPath(path: string): Promise<string | undefined>
  views: Parameters<typeof composeAgentApi>[0]['views']
  capture: Parameters<typeof composeAgentApi>[0]['capture']
  ecsModel: Parameters<typeof composeAgentApi>[0]['ecsModel']
  chats: Parameters<typeof composeAgentApi>[0]['chats']
  /** Der Weg einer Aktion des Steuerns zu einem Fenster (`AppWindows.steering`, agenten-zugriff/10). */
  steering: ShowParts['steering']
  /** Die Felder der Fenster für `board.show-ticket-copy` (workflow-board/83). */
  fileReading: NonNullable<Parameters<typeof composeAgentApi>[0]['fileReading']>
  previewFields: NonNullable<Parameters<typeof composeAgentApi>[0]['previewFields']>
  ticketCopies: NonNullable<Parameters<typeof composeAgentApi>[0]['ticketCopies']>
  /** Wer die Checks eines Projekts kennt, für das gekoppelte Handy (checks/14). */
  projectChecks?: Parameters<typeof composeAgentApi>[0]['projectChecks']
  /** Wer Tickets mit Pull Requests verknüpft, für das gekoppelte Handy (remote-control/530). */
  pullTickets?: Parameters<typeof composeAgentApi>[0]['pullTickets']
  /** Was ein Fenster vor und nach einer Aufnahme zeigt (`AppWindows.shownFiles`, agenten-zugriff/65). */
  shownFiles?: Parameters<typeof composeAgentApi>[0]['shownFiles']
  /** Fassung der App, Fenster und offene Umgebungen, für `core.status` (agenten-zugriff/34, 47). */
  core: Pick<
    Parameters<typeof composeAgentApi>[0]['core'],
    'appVersion' | 'windowOpen' | 'openEnvironments' | 'recording' | 'listPlugins'
  >
  /**
   * Öffnet den Ordner eines Client-Tokens ohne Fenster (`EnvironmentOpener.openWithoutWindow`); nur bei `minimap serve`.
   * Mit Fenstern öffnet ihn der Nutzer, und ein Aufruf antwortet auch ohne.
   */
  openWithoutWindow?(
    path: AbsolutePath,
    stillWanted: () => boolean,
    clientId: string
  ): ReturnType<EnvironmentOpener['openWithoutWindow']>
  /** Gibt nur die Öffnung dieses Clients frei, sobald sein Token ungültig ist (ADR 0073). */
  clientRevoked?(clientId: string): void
  /** Die Dienste je Umgebung (agenten-zugriff/54). */
  services: Parameters<typeof composeAgentApi>[0]['services']
  boardRoot: Parameters<typeof composeAgentApi>[0]['boardRoot']
  /** Die Ereignisse des Kerns für `events.subscribe` (agenten-zugriff/42). */
  feed: Parameters<typeof composeAgentApi>[0]['events']
  log: Pick<Logger, 'error' | 'warn'>
  /** Benennt laufende Operationen für den Wächter des Hauptthreads (remote-control/313). */
  during?: Parameters<typeof composeAgentApi>[0]['during']
  /**
   * Die lokale Tür (`AppParts.agentDoorHost`) und der Ordner der Nutzerdaten, in dem ihre Datei liegt. Ohne Fenster
   * (Autopilot, `minimap autopilot`) keine: Der Lauf teilt das Profil mit der App und überschriebe sonst ihre Datei.
   */
  door: { host: AgentDoorHost; userData: string } | undefined
  /** Hört jeden Wechsel der Tür neben den Fenstern (`minimap serve`). */
  doorChanged?: (state: AgentDoorState) => void
  /** Beendet den Kern auf `minimap stop`; nur bei `minimap serve`. */
  stop?: Parameters<typeof composeAgentDoor>[0]['stop']
}

/**
 * Die Client-Tokens, wie Route und Treiber sie bedienen: Nach Anlegen und Widerruf bekommen die Fenster den neuen
 * Stand (Zeilen „Vorab erteilt“) und `client-tokens.changed`, damit jedes Fenster seine Liste neu liest; ein
 * Widerruf nimmt dazu die vorab erteilten Zugriffe des Clients aus der Einstellung.
 */
function announced(
  clients: ClientTokens,
  access: ReturnType<typeof composeAccess>,
  registry: Pick<WindowRegistry, 'pages' | 'environmentOf'>,
  platform: PathPlatform
): ClientTokens {
  const changed = (): void => {
    access.refresh()
    for (const page of registry.pages()) {
      const environment = registry.environmentOf(page)?.path
      const rows = environment ? clientTokenRowsIn(clients.list(), environment, platform) : []
      publish(page, clientTokensContract.changed, rows)
    }
  }
  return {
    ...clients,
    async create(name, environment, way) {
      const created = await clients.create(name, environment, way)
      changed()
      return created
    },
    async revoke(clientId, way) {
      const revoked = await clients.revoke(clientId, way)
      access.forgetClient(clientId)
      changed()
      return revoked
    }
  }
}

/** Alles, wonach ein Gerät etwas nicht mehr darf: Änderung oder Ablauf der Kopplung und ein geschlossenes Fenster. */
function changesOf(
  devices: Pick<Devices, 'onChange'>,
  onWindowClosed: AgentApiSources['onWindowClosed']
): Devices['onChange'] {
  return (listener) => {
    const stops = [devices.onChange(listener), onWindowClosed(listener)]
    return () => {
      for (const stop of stops) stop()
    }
  }
}

export function composeAgentApiWiring(
  { operations, ...sources }: AccessSources & Pick<Parameters<typeof composeAgentApi>[0], 'operations'>,
  api: AgentApiSources
): ReturnType<typeof composeAccess> & {
  gate: AgentApiGate
  clientTokens: ClientTokens
  /** Die gekoppelten Geräte von Remote Control; ohne Journal keine. */
  devices: Devices | undefined
  /** Das Zertifikat, mit dem Remote Control startet; ohne Geräte keines. */
  remoteCertificate: RemoteCertificate | undefined
  /** Nimmt den Dienst der Vorschläge an; er entsteht erst mit den Routen (workflows/78). */
  connectProposals(service: AutopilotProposals): void
  doorVariables(): Record<string, string>
  /** Die Operationen, die ein eigener Lauf in dieser Umgebung jetzt hat; mit ausgeschaltetem Schalter keine. */
  operationsIn(environment: AbsolutePath): readonly string[]
  agentDoor: { state(): AgentDoorState }
  /** Die offenen Anfragen für das Terminal von `minimap serve` (agenten-zugriff/46); nie für die Tür. */
  accessRequests(): AccessRequests
} {
  const platform = pathPlatformFor(sources.platform)
  const now = () => Date.now()
  const journalFile = api.grantJournalFile
  const journal = journalFile && createGrantJournal({ file: journalFile, now, platform, log: api.log })
  // `access` steht erst nach dem Register; widerrufen wird ein Token frühestens aus der Oberfläche.
  const clients = createClientTokens({
    file: api.clientTokenFile,
    endAllOf(holder) {
      // Der Widerruf gilt vor dem Speichern und auch bei einem Schreibfehler.
      composed.access.endAllOf(holder)
      if (holder.kind === 'client') api.clientRevoked?.(holder.clientId)
    },
    now,
    journal,
    log: api.log
  })
  const nameOf = holderNameOf(() => clients.list(), holderId)
  let proposals: AutopilotProposals | undefined
  const composed = composeAccess({
    ...sources,
    nameOf,
    journal,
    clientsIn: (environment) =>
      clients
        .list()
        .filter((entry) => sameFolder(entry.environment, environment, platform))
        .map(({ clientId }) => clientId)
  })
  const devices =
    journal &&
    api.deviceFile &&
    createDevices({ file: api.deviceFile, journal, now, log: api.log, changes: createStateSource() })
  // Nach dem Abgleich der Stufen: Er liest das Journal zuerst.
  void devices?.start()
  // Nach dem Ende der nativen Sessions auch die letzten Zeilen des Geräteprotokolls abwarten.
  const deviceJournal = api.deviceJournal
  if (deviceJournal)
    sources.own<Shutdown & Disposable>({
      name: 'device-journal.save',
      shutdown: () => deviceJournal.save?.(),
      dispose() {}
    })
  // Letzte Gelegenheit für einen Entzug, der sich bisher nicht speichern ließ; ohne einen geschieht nichts.
  if (devices)
    sources.own<Shutdown & Disposable>({ name: 'devices.save', shutdown: () => devices.save(), dispose() {} })
  // Der Abschnitt „Journal“ der Fenster liest neu.
  devices?.onChange(() => composed.refresh())
  const remoteCertificate =
    devices &&
    api.certificateFile &&
    createRemoteCertificate({
      ...{ file: api.certificateFile, journal, log: api.log },
      devicesNamed: devices.named,
      onRecorded: () => composed.refresh()
    })
  const loaded = clients.load().then((read) => {
    if ('reason' in read) api.log.error('agent-api.client-tokens', read.reason)
    return !('reason' in read)
  })
  const clientTokens = announced(clients, composed, sources.registry, platform)
  /** Der Ordner, wie ihn das Öffnen im Fenster ergäbe (`open-environment.ts`). */
  const folderOf = async (path: string): Promise<AbsolutePath | undefined> => {
    const folder = v.safeParse(absolutePathSchema, await api.canonicalPath(path))
    return folder.success && (await sources.files.folderAt(folder.output)) ? folder.output : undefined
  }
  const callerOf = createCallerOf({ sessions: api.sessionTokens, clients })
  const { openWithoutWindow } = api
  const isOpen = (environment: AbsolutePath): boolean =>
    api.core.openEnvironments().some((open) => samePath(open, environment, platform))
  /** Der Ordner kommt nur aus dem Token. Widerrufen, während er geprüft wurde: Er bleibt zu. */
  const environmentOpen: OpensEnvironment | undefined =
    openWithoutWindow &&
    (async (caller) => {
      if (caller.kind !== 'external') return true
      const valid = () => clients.list().some(({ clientId }) => clientId === caller.client)
      const opened = await openWithoutWindow(caller.environment, valid, caller.client)
      // Auch eine profilweite Operation darf nach einem Widerruf keine neue Anfrage anlegen.
      return valid() ? !('reason' in opened) : 'access-revoked'
    })
  const { gate } = sources.own(
    composeAgentApi({
      during: api.during,
      log: api.log,
      sessionReaders: api.sessionReaders,
      endpoint: api.endpoint,
      settings: sources.settings,
      access: composed.access,
      callerOf,
      environmentOpen,
      isOpen,
      operations,
      views: api.views,
      capture: api.capture,
      shownFiles: api.shownFiles,
      ecsModel: api.ecsModel,
      chats: api.chats,
      services: api.services,
      fileReading: api.fileReading,
      previewFields: api.previewFields,
      ticketCopies: api.ticketCopies,
      feedback: api.feedback,
      projectChecks: api.projectChecks,
      pullTickets: api.pullTickets,
      boardRoot: api.boardRoot,
      grants: journal,
      deviceJournal: api.deviceJournal,
      paired: devices && { recognize: devices.recognize, onChange: changesOf(devices, api.onWindowClosed) },
      deciding: {
        granting: {
          ...{ grant: composed.agentAccess.window.grant, list: composed.agentAccess.window.list },
          ...{ preGrant: composed.access.preGrant, decline: composed.access.decline }
        },
        clientTokens: { tokens: clientTokens, platform },
        devices,
        remoteCertificate
      },
      show: { steering: api.steering, files: sources.files, nameOf },
      events: api.feed,
      autopilots: { proposals: () => proposals, nameOf },
      core: { ...api.core, platform, records: () => composed.access.current() }
    })
  )
  const minimapServer = minimapSwitch(sources.settings)
  const doorAt = api.door
  const door =
    doorAt &&
    sources.own(
      composeAgentDoor({
        // Die Tür folgt dem Schalter `mcpServerMinimap` bei jedem Aufruf, wie der Server am Endpunkt.
        gate: gateWhileOn(gate, minimapServer),
        sessions: api.sessionTokens,
        clients,
        userData: doorAt.userData,
        system: sources.platform,
        host: doorAt.host,
        stop: api.stop,
        tokens: createTokenDesk({
          ...{ clients: clientTokens, loaded, register: composed.access, folderOf },
          serverOn: () => minimapServer.on()
        }),
        openAmong: (folders) =>
          folders.filter((folder) => api.core.openEnvironments().some((open) => sameFolder(open, folder, platform))),
        onFailed: (reason) => api.log.error('agent-api.door', reason),
        // Das Wort „Lokale Tür“ in Einstellungen › MCP-Server folgt jedem Wechsel, in jedem Fenster.
        onStateChanged: (state) => {
          for (const page of sources.registry.pages()) publish(page, agentDoorContract.stateChanged, state)
          api.doorChanged?.(state)
        }
      })
    )
  return {
    ...composed,
    gate,
    accessRequests: () => createAccessRequests({ register: composed.access, nameOf }),
    connectProposals: (service) => void (proposals = service),
    clientTokens,
    devices,
    remoteCertificate,
    doorVariables: () => door?.variables() ?? {},
    operationsIn: (environment) => operationsOfRun(gate, environment),
    // Ohne Tür gibt es kein Fenster, das nach ihr fragt.
    agentDoor: { state: () => door?.state() ?? { state: 'opening' } }
  }
}
