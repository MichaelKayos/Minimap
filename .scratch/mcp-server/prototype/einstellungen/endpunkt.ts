/**
 * Der Hauptprozess des MCP-Endpunkts im Clickdummy (seit mcp-server/07): beantwortet die Anfragen des Vertrags
 * `mcp-endpoint` über den falschen Transport und meldet Wechsel als Ereignis, wie der echte Kern. So zeigt der
 * Clickdummy die echte Gruppe (`SettingsMcpServerGroup.vue`) mit dem echten Store. Ein Zustand des Panels setzt den
 * Endpunkt über `apply`; Klicks laufen danach durch die echten Anfragen (im Protokoll, weil sie schreiben).
 */
import { contract } from '@src/shared/contract'
import type { McpEndpointState, McpServerName } from '@src/shared/mcp/endpoint'
import type { McpMonitorSnapshot } from '@src/shared/mcp/monitor'
import { useClickdummy } from '@clickdummy/kit'
import type { SampleTransport } from '@clickdummy/workbench'
import { DEFAULT_PORT, monitorOf, TOKEN } from './daten'

export interface EndpointScenario {
  endpoint: McpEndpointState
  /** Abgeschaltete Server (Einstellungen `mcpServerExtensions`, `mcpServerInbox`). */
  disabled: readonly McpServerName[]
}

const SWITCHES = { extensions: 'mcpServerExtensions', inbox: 'mcpServerInbox' } as const

/** Der Endpunkt des Clickdummys; `load` und `long` gelten bis zum Neuladen. */
function fakeEndpoint(sample: SampleTransport, options: { load: boolean; long: boolean }) {
  let state: McpEndpointState = { state: 'off' }
  let monitor = monitorOf(false, options.load, options.long)
  let token = TOKEN
  let portInUse = false

  const setState = (next: McpEndpointState): McpEndpointState => {
    state = next
    sample.emit(contract.mcpEndpoint.stateChanged, next)
    return next
  }
  const setMonitor = (next: McpMonitorSnapshot): void => {
    monitor = next
    sample.emit(contract.mcpEndpoint.monitorChanged, next)
  }

  sample.answer(contract.mcpEndpoint.state, () => state)
  sample.answer(contract.mcpEndpoint.monitor, () => monitor)
  sample.answer(contract.mcpEndpoint.token, () => ({ token }))
  sample.answer(contract.mcpEndpoint.startupHint, () => null)
  // „Starten“ zeigt kurz *startet*; im Zustand „Port belegt“ trifft es wieder auf den belegten Port.
  sample.answer(contract.mcpEndpoint.start, async () => {
    setState({ state: 'starting', port: DEFAULT_PORT })
    await new Promise((resolve) => setTimeout(resolve, 700))
    if (portInUse) return setState({ state: 'port-in-use', port: DEFAULT_PORT })
    setMonitor(monitorOf(true, options.load, options.long))
    return setState({ state: 'running', port: DEFAULT_PORT })
  })
  sample.answer(contract.mcpEndpoint.stop, () => {
    setMonitor(monitorOf(false, options.load, options.long))
    return setState({ state: 'stopped' })
  })
  sample.answer(contract.mcpEndpoint.renewToken, () => {
    token = `mm_${crypto.randomUUID().replaceAll('-', '')}${'R'.repeat(11)}`
    setMonitor({ ...monitor, clients: [] })
    return { ok: true }
  })
  sample.answer(contract.mcpEndpoint.disconnect, ({ server }) => {
    setMonitor({ ...monitor, clients: monitor.clients.filter((client) => server && client.server !== server) })
    return { ok: true }
  })

  return {
    /** Setzt den Zustand des Panels: Endpunkt, Bild und Schalter, wie ein Wechsel im Hauptprozess. */
    apply(scenario: EndpointScenario): void {
      portInUse = scenario.endpoint.state === 'port-in-use'
      setMonitor(monitorOf(scenario.endpoint.state === 'running', options.load, options.long))
      setState(scenario.endpoint)
      for (const [server, key] of Object.entries(SWITCHES))
        sample.emit(contract.settings.changed, { key, value: !scenario.disabled.includes(server as McpServerName) })
    }
  }
}

type FakeEndpoint = ReturnType<typeof fakeEndpoint>
let installed: FakeEndpoint | undefined

/** Aus `data` in main.ts: beantwortet die Anfragen, Lastdaten und langer Name nach dem Panel. */
export function installEndpoint(sample: SampleTransport): void {
  const { load, isOn } = useClickdummy()
  installed = fakeEndpoint(sample, { load, long: isOn('lange-namen') })
}

/** Der eingerichtete Endpunkt, für den Rahmen (`Einstellungen.vue`). */
export function clickdummyEndpoint(): FakeEndpoint {
  if (!installed) throw new Error('installEndpoint(sample) fehlt in main.ts.')
  return installed
}
