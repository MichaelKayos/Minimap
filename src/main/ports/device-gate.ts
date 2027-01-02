/**
 * Wie ein gekoppeltes Gerät das Tor der Agenten-API erreicht (agenten-zugriff/49, 60). Das Tor prüft Token und Rechte je
 * Aufruf; welche Sessions und Projekte es gibt und wie ihr Terminal zu lesen ist, sagt ihm der Aufrufer über
 * `DeviceTargets`. So kennt das Tor weder Sessions noch Terminals, und die Fernsteuerung kennt das Tor nicht.
 */
import type { AgentApiAnswer } from '../../shared/agent-api/mcp-face'
import type { AbsolutePath } from '../../shared/brands'
import type { StartProgress } from '../../shared/remote/start-steps'
import type { DeviceOrder, DeviceStarts, DeviceWriter } from './device-orders'

/** Der Bestand hinter den Kennungen, die ein Gerät nennt; ein Pfad kommt nie von ihm. */
export interface DeviceTargets {
  writer?: (id: string, current: () => boolean, order: DeviceOrder) => DeviceWriter | undefined
  routines?:
    | ((
        root: AbsolutePath,
        action: import('../../shared/remote/routines').RoutineOrder['action'],
        authorized: () => boolean,
        device: string,
        request?: string
      ) => Promise<import('../../shared/remote/routines').RoutineReply>)
    | undefined
  starts?: DeviceStarts
  pulls?: Pick<import('./device-pulls').DevicePulls, 'list' | 'inspect' | 'arrange' | 'rank' | 'recordOf' | 'renew'>
  sessions?: Pick<import('./remote-control').RemoteChat, 'list' | 'read' | 'earlier' | 'watch'>
  isTerminal?: (id: string) => boolean
  projects?: () =>
    | import('../../shared/remote').RemoteProject[]
    | Promise<import('../../shared/remote').RemoteProject[]>
  allowed?: (type: 'session' | 'project', id: string) => Promise<boolean>
  terminal?: import('./device-terminal').DeviceTerminal
  /** Nur für das Protokoll im Kern, nie für die Antwort ans Gerät. */
  sessionId?(id: string): string | undefined
  /** Bis hierhin war der Chat am Gerät zu sehen; `undefined`: Es gibt ihn dort nicht. */
  seen?(seen: import('../../shared/remote/seen').RemoteSeen): boolean | undefined
  /** Beantwortet die Frage eines Agenten; `authorized` gilt noch einmal unmittelbar vor dem Speichern. */
  answer?(
    order: import('../../shared/remote/question').RemoteAnswer,
    authorized: () => boolean,
    /** Das Gerät, das antwortet. */
    device: string
  ): Promise<import('../../shared/remote/question').RemoteAnswered>
  /** Hängt Sessions an einen Agenten oder löst sie; `authorized` gilt noch einmal unmittelbar vor dem Speichern. */
  assign?(
    order: import('../../shared/remote/agent-sessions').RemoteAssignment,
    authorized: () => boolean
  ): Promise<import('../../shared/remote/agent-sessions').RemoteAssigned>
  session(id: string): AbsolutePath | undefined
  project(id: string): AbsolutePath | undefined
  hasWindow(root: AbsolutePath): boolean
}

/** Ein Element eines Stroms; `ended` und `reason` sind immer das letzte. */
type DeviceStreamPart =
  | { readonly seq: number; readonly snapshot: unknown }
  | { readonly seq: number; readonly change: unknown }
  | { readonly ended: true }
  | { readonly reason: string }

/** Die Aufrufe eines Geräts am Tor. */
export interface DeviceConnection {
  call(
    operation: string,
    input: unknown,
    options?: {
      deviceCurrent?: (() => boolean) | undefined
      /** Erfährt die Schritte eines Starts. */
      onProgress?: ((progress: StartProgress) => void) | undefined
      /** Bricht einen Start ab. */
      cancelled?: AbortSignal | undefined
    }
  ): Promise<AgentApiAnswer>
  subscribe(
    operation: string,
    input: unknown,
    options?: { signal?: AbortSignal | undefined }
  ): Promise<AsyncIterable<DeviceStreamPart> | { reason: string }>
}

/** Der Zugang für das Token eines Geräts. */
export type DeviceGate = (token: string, targets: DeviceTargets) => DeviceConnection
