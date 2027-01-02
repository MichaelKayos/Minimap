/**
 * Die Agenten-API im Zusammenbau (agenten-zugriff/14): das Tor aus Katalog, Handlern und dem Register der Zugriffe,
 * und der Server `minimap` unter `/mcp/minimap`, solange sein Schalter `mcpServerMinimap` an ist. Aus hängt ihn aus:
 * Neue Anfragen bekommen `server-disabled`, offene Verbindungen dieses Servers enden (`McpEndpoint.mount`).
 *
 * Das Register (`access`, Ticket 17: `access-parts.ts`) und die Erkennung der Aufrufer (`callerOf`, Ticket 15) kommen
 * als Teile herein. Ohne Erkennung gilt `nobodyCalls`: Jeder Aufruf antwortet `no-caller`, kein Handler läuft.
 */
import type { AbsolutePath } from '../../shared/brands'
import { KERNEL_OPERATIONS } from '../../shared/agent-api/kernel-operations'
import { holds, type HeldLines } from '../../shared/util/async-iterable'
import {
  agentApiHandlers,
  probeOperations,
  createAgentApiGate,
  minimapMcpServer,
  withHumanOnlyLog,
  type AccessRegister,
  type AgentApiGate,
  type AgentApiHandlerParts,
  type CallerOf,
  type ContributedOperations,
  type OpensEnvironment,
  type StreamElement
} from '../agent-api'
import { mountWhileOn, type McpEndpoint } from '../mcp-endpoint'
import type { MainThreadWatch } from '../diagnostics'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import type { Settings } from '../settings'

/** Erkennt niemanden: bis die Tokens da sind (Ticket 15), bekommt jeder Aufruf `no-caller`. */
export const nobodyCalls: CallerOf = () => ({ reason: 'no-caller' })

interface AgentApiWiring {
  /** Benennt laufende Operationen für den Wächter des Hauptthreads (remote-control/313). */
  during?: MainThreadWatch['during'] | undefined
  log?: Pick<Logger, 'warn'> | undefined
  sessionReaders?: AgentApiHandlerParts['sessionReaders']
  endpoint: Pick<McpEndpoint, 'mount'>
  settings: Pick<Settings, 'get' | 'onSet'>
  /** `peek` und `onChange` bewachen einen Strom (agenten-zugriff/38). */
  access: Pick<AccessRegister, 'check' | 'peek' | 'onChange'>
  callerOf: CallerOf
  /** Die Operationen der Kern-Erweiterungen (agenten-zugriff/24); ohne nur die des Kerns. */
  operations?: ContributedOperations | undefined
  /** Öffnet die Umgebung des Aufrufers (agenten-zugriff/47); nur im Kern aus `minimap serve`. */
  environmentOpen?: OpensEnvironment | undefined
  /** Ist diese Umgebung offen? Nur gefragt, wenn eine Erweiterung sie nennt (agenten-zugriff/48). */
  isOpen?: ((environment: AbsolutePath) => boolean) | undefined
  /** Der Stand der Ansicht je Fenster für Anwendungsfall 1 (`AppWindows.views`, agenten-zugriff/08). */
  views: AgentApiHandlerParts['views']
  /** Die Aufnahme des Fensters für den Blick (`AppParts.windowCapture`, agenten-zugriff/09). */
  capture: AgentApiHandlerParts['capture']
  /** Das Produktmodell für `ecs.*`, solange das Design-Studio an ist (studio-ecs/33). */
  ecsModel: AgentApiHandlerParts['ecsModel']
  /** Fragt das Fenster vor und nach einer Aufnahme (agenten-zugriff/65). */
  shownFiles?: AgentApiHandlerParts['shownFiles']
  /** Für Anwendungsfall 2 (agenten-zugriff/10): der Weg zu einem Fenster, die Dateien, die Namen der Aufrufer. */
  show: Pick<AgentApiHandlerParts, 'steering' | 'files' | 'nameOf'>
  /** Vorschläge für Autopiloten und die Namen der Agenten (workflows/78). */
  autopilots: AgentApiHandlerParts['autopilots']
  /** Die nativen Chats, damit einer sich selbst benennen kann (remote-control/127). */
  chats: AgentApiHandlerParts['chats']
  /** Die Ereignisse für `events.subscribe` (agenten-zugriff/42). */
  events: AgentApiHandlerParts['events']
  /** Was `core.status` über den Kern nennt (agenten-zugriff/34). */
  core: AgentApiHandlerParts['core']
  /** Die Dienste je Umgebung (agenten-zugriff/54). */
  services: AgentApiHandlerParts['services']
  /** Die Felder der Fenster für `board.show-ticket-copy` (workflow-board/83). */
  fileReading?: AgentApiHandlerParts['fileReading']
  previewFields?: AgentApiHandlerParts['previewFields']
  ticketCopies?: AgentApiHandlerParts['ticketCopies']
  feedback?: AgentApiHandlerParts['feedback']
  projectChecks?: AgentApiHandlerParts['projectChecks']
  pullTickets?: AgentApiHandlerParts['pullTickets']
  /** Der Ordner des Boards einer Umgebung, für `view.show` und `view.capture` (agenten-zugriff/65). */
  boardRoot: NonNullable<AgentApiHandlerParts['boardRoot']>
  /** Das Journal der Erteilungen für `access.journal` (agenten-zugriff/45). */
  grants?: AgentApiHandlerParts['grants']
  /** Erteilen und die Client-Tokens, was nur der Mensch am Fenster auslöst (agenten-zugriff/44). */
  deviceJournal?: import('../ports/device-journal').DeviceJournal | undefined
  paired?: Pick<import('../ports/remote-control').PairedDevices, 'recognize' | 'onChange'> | undefined
  deciding?: Pick<AgentApiHandlerParts, 'granting' | 'clientTokens' | 'devices' | 'remoteCertificate'>
}

/** Der Schalter `mcpServerMinimap`: sein Stand und jede Änderung. */
export function minimapSwitch(settings: Pick<Settings, 'get' | 'onSet'>): GateSwitch {
  return {
    on: () => settings.get('mcpServerMinimap'),
    onChange: (listener) => ({ dispose: settings.onSet((key) => key === 'mcpServerMinimap' && listener()) })
  }
}

interface GateSwitch {
  on(): boolean
  onChange(listener: () => void): Disposable
}

const disabled = { reason: 'server-disabled' } as const

/** Wann der Schalter ausging, ab jetzt bis `dispose`: einmal aus heißt aus, auch wenn er gleich wieder angeht. */
function switchedOff({ on, onChange }: GateSwitch): { gone: AbortSignal } & Disposable {
  const gone = new AbortController()
  const watched = onChange(() => {
    if (!on()) gone.abort()
  })
  return { gone: gone.signal, dispose: () => watched.dispose() }
}

/** Der Strom, dessen letztes Element `server-disabled` ist, sobald `gone` abbricht; an seinem Ende ruft er `release`. */
function streamUntil(
  stream: AsyncIterable<StreamElement>,
  gone: AbortSignal,
  release: () => void
): HeldLines<StreamElement> {
  let over = false
  return {
    // Das letzte Element geht immer hinaus, auch wenn das Tor hier noch ein anderes gab.
    holds: () => over || holds(stream),
    [Symbol.asyncIterator]() {
      const elements = stream[Symbol.asyncIterator]()
      const end = () => {
        over = true
        release()
        return { done: true, value: undefined } as const
      }
      return {
        async next() {
          if (over) return end()
          const next = await elements.next()
          if (next.done) return end()
          const value = gone.aborted ? disabled : next.value
          if (!('seq' in value)) end()
          return { done: false, value }
        },
        async return() {
          await elements.return?.()
          return end()
        }
      }
    }
  }
}

/** Bricht ab, sobald der Aufrufer oder der Schalter es tut. */
const eitherOf = (asked: AbortSignal | undefined, gone: AbortSignal): AbortSignal =>
  asked ? AbortSignal.any([asked, gone]) : gone

/**
 * Das Tor, wie die lokale Tür es fragt (CLI und der Server `minimap` über stdio): Ist der Schalter `mcpServerMinimap`
 * aus, antwortet jeder Aufruf sofort `server-disabled`, auch in Sessions, die schon laufen (agenten-zugriff/14); ein
 * wartender bricht ab, und ein laufender Strom endet damit (agenten-zugriff/38). Die Liste ist dann leer, und jeder Wechsel meldet sie neu (agenten-zugriff/29).
 */
export function gateWhileOn(gate: AgentApiGate, state: GateSwitch): AgentApiGate {
  const { on, onChange } = state
  return {
    ...gate,
    available: (caller) => (on() ? gate.available(caller) : []),
    instructions: (caller) => (on() ? gate.instructions(caller) : undefined),
    onAvailableChange(listener) {
      const watched = [gate.onAvailableChange(listener), onChange(listener)]
      return { dispose: () => watched.forEach((one) => one.dispose()) }
    },
    async answer(call) {
      if (!on()) return disabled
      const watched = switchedOff(state)
      try {
        const answer = await gate.answer({ ...call, signal: eitherOf(call.signal, watched.gone) })
        return watched.gone.aborted ? disabled : answer
      } finally {
        watched.dispose()
      }
    },
    // Eigene Fassung, nicht aus `...gate`: Sonst liefe ein Strom am ausgeschalteten Schalter vorbei.
    async subscribe(call) {
      if (!on()) return disabled
      const watched = switchedOff(state)
      const stream = await gate.subscribe({ ...call, signal: eitherOf(call.signal, watched.gone) })
      // Wer abbricht, liest vielleicht nie bis zum Ende.
      if (call.signal?.aborted) watched.dispose()
      else call.signal?.addEventListener('abort', () => watched.dispose(), { once: true })
      if (!('reason' in stream)) return streamUntil(stream, watched.gone, () => watched.dispose())
      watched.dispose()
      return watched.gone.aborted ? disabled : stream
    }
  }
}

/** Das Tor für andere Gesichter (lokale Tür der CLI, Mini-Brain) und der eingehängte Server. */
export function composeAgentApi(parts: AgentApiWiring): { gate: AgentApiGate } & Disposable {
  // Ausdrücklich getypt: `catalog` fragt das Tor, zu dem es gehört.
  const plain: AgentApiGate = createAgentApiGate({
    deviceJournal: parts.deviceJournal,
    devices: parts.paired,
    operations: KERNEL_OPERATIONS,
    handlers: agentApiHandlers({
      sessionReaders: parts.sessionReaders && {
        ...parts.sessionReaders,
        sees: (caller, environment) =>
          'ok' in parts.access.peek({ caller, environment, required: 'see', pageIncluded: true })
      },
      views: parts.views,
      capture: parts.capture,
      shownFiles: parts.shownFiles,
      ecsModel: parts.ecsModel,
      autopilots: parts.autopilots,
      chats: parts.chats,
      events: parts.events,
      core: parts.core,
      services: parts.services,
      fileReading: parts.fileReading,
      previewFields: parts.previewFields,
      ticketCopies: parts.ticketCopies,
      feedback: parts.feedback,
      projectChecks: parts.projectChecks,
      pullTickets: parts.pullTickets,
      boardRoot: parts.boardRoot,
      grants: parts.grants,
      deviceJournal: parts.deviceJournal,
      catalog: { available: (caller) => plain.available(caller) },
      ...parts.deciding,
      ...parts.show
    }),
    access: parts.access,
    contributed: parts.operations,
    during: parts.during,
    environmentOpen: parts.environmentOpen,
    isOpen: parts.isOpen
  })
  const gate = withHumanOnlyLog(plain, parts.log)
  const mounted = mountWhileOn({
    endpoint: parts.endpoint,
    settings: parts.settings,
    key: 'mcpServerMinimap',
    name: 'minimap',
    server: minimapMcpServer({ gate, callerOf: parts.callerOf })
  })
  return { gate, dispose: () => mounted.dispose() }
}

/** Die Paketprobe benutzt nur den Geräteeingang. Kein Fenster, keine lokalen Clients oder Profile. */
export function composeProbeGate(devices: NonNullable<AgentApiWiring['paired']>): AgentApiGate['forDevice'] {
  const deny = () => ({ reason: 'no-access', askable: false }) as const
  return createAgentApiGate({
    devices,
    operations: probeOperations,
    handlers: agentApiHandlers({ probe: true }),
    access: { check: deny, peek: deny, onChange: () => ({ dispose: () => {} }) }
  }).forDevice
}
