/**
 * Der MCP-Endpunkt im Fenster (mcp-server/07, Spec Q3 bis Q5, Q9, Q20): Zustand, Bild der Überwachung (Clients und
 * letzte Aufrufe je Server, Ticket 06) und der Token für die Zeile zum Kopieren. Nur die Gruppe „MCP-Server“ der
 * Einstellungen liest ihn und folgt ihm, solange sie zu sehen ist (`useFollowers` in `SettingsMcpServerGroup.vue`):
 * kein Zeichen außerhalb der Einstellungen (Q20). Port, „Mit der App starten“ und die Schalter der Server sind
 * Einstellungen und gehen über den Store `settings`. Dazu der Zustand der lokalen Tür (agenten-zugriff/16), der
 * vom Endpunkt unabhängig ist, als Wort in derselben Gruppe.
 */
import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { AgentDoorState } from '../../../shared/agent-api/door-state'
import type { McpEndpointState, McpServerName } from '../../../shared/mcp/endpoint'
import type { McpMonitorSnapshot, McpServerActivity } from '../../../shared/mcp/monitor'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import { useNoticesStore } from './notices'

const idle = (): McpServerActivity => ({ mounted: false, tools: [], callCount: 0, calls: [] })

/** Das Bild, bis die erste Antwort kommt: keine Clients, keine Aufrufe. */
const emptyMonitor = (): McpMonitorSnapshot => ({
  clients: [],
  servers: { extensions: idle(), inbox: idle(), minimap: idle() }
})

export const useMcpEndpointStore = defineStore('mcp-endpoint', () => {
  const state = shallowRef<McpEndpointState>({ state: 'off' })
  const monitor = shallowRef<McpMonitorSnapshot>(emptyMonitor())
  const door = shallowRef<AgentDoorState>({ state: 'opening' })
  /** Bleibt im Speicher des Fensters; geht nie ins Protokoll. */
  const token = shallowRef<string | undefined>()
  /** Ein Ereignis, das vor der ersten Antwort kam, ist neuer als sie. */
  const heard = { state: false, monitor: false, door: false }

  /** Folgt Zustand und Überwachung, solange der Bereich des Aufrufers lebt, und liest einmal alles. */
  const follow = followOnce(() => {
    heard.state = false
    heard.monitor = false
    heard.door = false
    const stops = [
      api.mcpEndpoint.onStateChanged((next) => {
        heard.state = true
        state.value = next
      }),
      api.mcpEndpoint.onMonitorChanged((next) => {
        heard.monitor = true
        monitor.value = next
      }),
      api.agentDoor.onStateChanged((next) => {
        heard.door = true
        door.value = next
      }),
      // Ein anderes Fenster hat erneuert: Die Zeile zum Kopieren zeigte sonst den alten, ungültigen Token.
      api.events.on('mcp-endpoint.token-renewed', () => void readToken())
    ]
    void load()
    void readDoor()
    return stops
  })

  /** Zustand und Bild zusammen, der Token für sich: Scheitert er, steht der Zustand trotzdem da. */
  async function load(): Promise<void> {
    try {
      const [now, seen] = await Promise.all([api.mcpEndpoint.state(), api.mcpEndpoint.monitor(), readToken()])
      if (!heard.state) state.value = now
      if (!heard.monitor) monitor.value = seen
    } catch (error) {
      reportError('MCP-Endpunkt lesen', error)
    }
  }

  /** Für sich: Scheitert es, stehen Endpunkt und Token trotzdem da. */
  async function readDoor(): Promise<void> {
    try {
      const now = await api.agentDoor.state()
      if (!heard.door) door.value = now
    } catch (error) {
      reportError('Lokale Tür lesen', error)
    }
  }

  async function readToken(): Promise<void> {
    try {
      token.value = (await api.mcpEndpoint.token()).token
    } catch (error) {
      reportError('Token lesen', error)
    }
  }

  /** Start, Stopp und neuer Versuch; das Ergebnis ist der Zustand danach. */
  async function run(action: 'start' | 'stop'): Promise<void> {
    try {
      state.value = await api.mcpEndpoint[action]()
    } catch (error) {
      reportError(action === 'start' ? 'MCP-Endpunkt starten' : 'MCP-Endpunkt stoppen', error)
    }
  }

  /** „Token erneuern“ trennt alle Verbindungen; scheitert das Schreiben, gilt der alte weiter (ruhiger Hinweis). */
  async function renewToken(): Promise<void> {
    await renew()
    await readToken()
  }

  async function renew(): Promise<void> {
    try {
      const renewed = await api.mcpEndpoint.renewToken()
      if ('reason' in renewed) useNoticesStore().showNotice(m().mcpServer.renew.failed)
    } catch (error) {
      reportError('Token erneuern', error)
    }
  }

  /** „Verbindungen trennen“ eines Servers (Q25); das neue Bild kommt mit `monitorChanged`. */
  async function disconnect(server: McpServerName): Promise<void> {
    try {
      await api.mcpEndpoint.disconnect({ server })
    } catch (error) {
      reportError('Verbindungen trennen', error)
    }
  }

  return {
    state,
    monitor,
    token,
    door,
    follow,
    start: () => run('start'),
    stop: () => run('stop'),
    renewToken,
    disconnect
  }
})
