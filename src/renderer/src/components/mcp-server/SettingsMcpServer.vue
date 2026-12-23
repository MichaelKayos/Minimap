<script setup lang="ts">
/**
 * Gruppe „MCP-Server“ der Seite Einstellungen (mcp-server/07 aus dem Clickdummy 02, Q19): von oben nach unten
 * *Endpunkt*, *Server*, *Im Projekt* (Ticket 08) und zuletzt *Ohne laufende App (stdio)* (Ticket 09, `McpStdio.vue`).
 * Die Gruppe hält keinen Stand außer, welcher Server aufgeklappt ist; alles andere meldet sie nach oben
 * (`SettingsMcpServerGroup.vue` verbindet sie mit den Stores). Ohne offenen Ordner steht unter *Im Projekt* nur
 * „Kein Ordner offen“ (Q23); unter Windows nennt dort eine ruhige Zeile, dass der Agent `PWD` braucht (die Einträge
 * nennen den Ordner über diese Variable, PowerShell setzt sie nicht). *stdio* zeigt, was Erweiterungen beitragen (die Inbox ihre MCP-Konfiguration, Q28);
 * ohne Beitrag fehlt der Abschnitt. Unter dem Endpunkt steht der Zustand der lokalen Tür der CLI als Wort
 * (agenten-zugriff/16, `McpDoor.vue`), wenn die Gruppe ihn bekommt.
 */
import { computed, ref, useId } from 'vue'
import type { AgentDoorState } from '../../../../shared/agent-api/door-state'
import type { McpEndpointState, McpServerName } from '../../../../shared/mcp/endpoint'
import type {
  ProjectSetupAction,
  ProjectSetupCommand,
  ProjectSetupResult,
  ProjectSetupStatus
} from '../../../../shared/mcp/project-setup'
import { useMessages } from '../../composables/use-i18n'
import type { McpServerRowId, McpServerRowView } from '../../settings/mcp-server-rows'
import McpDoor from './McpDoor.vue'
import McpEndpoint from './McpEndpoint.vue'
import McpProject from './McpProject.vue'
import McpServerRow from './McpServerRow.vue'
import McpStdio from './McpStdio.vue'

const props = defineProps<{
  endpoint: McpEndpointState
  /** Der Zustand der lokalen Tür (agenten-zugriff/16); ohne ihn fehlt die Zeile. */
  door?: AgentDoorState | undefined
  withApp: boolean
  port: number
  token: string | undefined
  windows: boolean
  servers: readonly McpServerRowView[]
  /** Der Name des Ordners der Umgebung; ohne ihn ist keiner offen. */
  folder: string | undefined
  /** Die Einrichtung im Projekt; noch nicht gelesen: `undefined`. */
  project: ProjectSetupStatus | undefined
  /** Schreibt nach Bestätigung im Diff (Store `mcp-project`). */
  applyProject: (command: ProjectSetupCommand) => Promise<ProjectSetupResult | undefined>
  /** Die Teile des Abschnitts *stdio* aus den Erweiterungen, die laufen (`stdioSettings`); ohne sie fehlt er. */
  stdio?: readonly object[] | undefined
  /** Beim Erscheinen: aufgeklappter Server, offene Rückfrage und offener Diff (für den Clickdummy). */
  initiallyOpen?: McpServerRowId | undefined
  asking?: boolean
  projectAsking?: ProjectSetupAction | undefined
}>()
const emit = defineEmits<{
  start: []
  stop: []
  'update:withApp': [on: boolean]
  'update:port': [port: number]
  renew: []
  toggle: [server: McpServerName, on: boolean]
  disconnect: [server: McpServerName]
}>()

const t = useMessages()
const words = computed(() => t.value.mcpServer.sections)
const headingId = useId()
const opened = ref<McpServerRowId | undefined>(props.initiallyOpen)
const running = computed(() => props.endpoint.state === 'running')
const projectFiles = computed(() =>
  props.project && 'files' in props.project && props.folder ? props.project.files : undefined
)
/** „Token erneuern“ trennt alle Verbindungen, jede MCP-Sitzung einmal. */
const connections = computed(() => props.servers.reduce((sum, server) => sum + server.clients.length, 0))

const shared = (id: McpServerRowId): McpServerName | undefined => (id === 'studio' ? undefined : id)

function toggle(id: McpServerRowId, on: boolean): void {
  const server = shared(id)
  if (server) emit('toggle', server, on)
}

function disconnect(id: McpServerRowId): void {
  const server = shared(id)
  if (server) emit('disconnect', server)
}
</script>

<template>
  <div class="mcp-server">
    <section :aria-labelledby="`${headingId}-endpoint`" data-section="endpoint" data-setting="mcp-endpoint">
      <h3 :id="`${headingId}-endpoint`">{{ words.endpoint }}</h3>
      <McpEndpoint
        :endpoint="endpoint"
        :with-app="withApp"
        :port="port"
        :token="token"
        :connections="connections"
        :windows="windows"
        :asking="asking"
        @start="emit('start')"
        @stop="emit('stop')"
        @update:with-app="(on) => emit('update:withApp', on)"
        @update:port="(value) => emit('update:port', value)"
        @renew="emit('renew')"
      />
      <McpDoor v-if="door" :door="door" />
    </section>
    <section class="servers" :aria-labelledby="`${headingId}-servers`" data-section="servers">
      <h3 :id="`${headingId}-servers`">{{ words.servers }}</h3>
      <ul class="switch-list">
        <McpServerRow
          v-for="server in servers"
          :key="server.id"
          :server="server"
          :open="opened === server.id"
          :endpoint-running="running"
          @update:open="(open) => (opened = open ? server.id : undefined)"
          @toggle="(on) => toggle(server.id, on)"
          @disconnect="disconnect(server.id)"
        />
      </ul>
    </section>
    <!-- Abschnitt *Zugriff* der Agenten-API (agenten-zugriff/17), gefüllt von SettingsMcpServerGroup.vue. -->
    <slot name="access" />
    <section class="project" :aria-labelledby="`${headingId}-project`" data-section="project">
      <h3 :id="`${headingId}-project`">{{ words.project }}</h3>
      <template v-if="projectFiles && folder">
        <McpProject
          v-for="file in projectFiles"
          :key="file.file"
          :folder="folder"
          :file="file"
          :apply="applyProject"
          :asking="projectAsking"
        />
        <p v-if="windows" class="windows-pwd">
          {{ t.mcpServer.project.windowsPwd }} <code>{{ t.mcpServer.project.windowsPwdCommand }}</code>
        </p>
      </template>
      <p v-else-if="project || !folder" class="settings-empty">{{ t.mcpServer.project.noFolder }}</p>
    </section>
    <McpStdio v-if="stdio?.length" :parts="stdio" />
  </div>
</template>

<style scoped>
/* Schmale Seiten stellen Zustand und Knöpfe unter den Namen (`switch-list` in settings-page.css, McpServerRow.vue). */
.mcp-server {
  container-type: inline-size;
}

.servers,
.project {
  margin-top: 8px;
}

/* Unter Windows: eine ruhige Zeile unter den Dateien, der Befehl zum Kopieren in Monospace. */
.windows-pwd {
  margin: 8px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.windows-pwd code {
  font-family: var(--mono);
  color: var(--text);
  overflow-wrap: anywhere;
}
</style>
