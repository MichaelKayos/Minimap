<script setup lang="ts">
/**
 * Gruppe „MCP-Server“ der Seite Einstellungen, direkt nach „Erweiterungen“ (mcp-server/07): verbindet die Gruppe
 * (`SettingsMcpServer.vue`) mit dem Store `mcp-endpoint` und den Einstellungen `mcpEndpointPort`,
 * `mcpEndpointAutoStart`, `mcpServerExtensions`, `mcpServerInbox` und `mcpServerMinimap`. Nur hier folgt das Fenster dem Endpunkt, und nur
 * solange die Seite zu sehen ist (Q20: kein Zeichen außerhalb der Einstellungen). Die Einrichtung im Projekt (Store
 * `mcp-project`, Ticket 08) liest sie beim Erscheinen und wenn die Umgebung des Fensters wechselt; schreiben tut nur
 * die Bestätigung im Diff. Den Abschnitt *Ohne laufende App (stdio)* füllen die Erweiterungen, die laufen
 * (`stdioSettings` im Store `plugin-slots`, Ticket 09; die Inbox ihre MCP-Konfiguration): Die Gruppe kennt keine.
 */
import { computed, watch } from 'vue'
import type { McpServerName } from '../../../../shared/mcp/endpoint'
import { api } from '../../app/api'
import { useFollowers } from '../../composables/use-followers'
import { serverRows } from '../../settings/mcp-server-rows'
import { useEnvironmentStore } from '../../stores/environment'
import { useMcpEndpointStore } from '../../stores/mcp-endpoint'
import { useMcpProjectStore } from '../../stores/mcp-project'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useSettingsStore } from '../../stores/settings'
import SettingsMcpServer from '../mcp-server/SettingsMcpServer.vue'
import AccessSettings from '../agent-access/AccessSettings.vue'
import ClientTokenSettings from '../agent-access/ClientTokenSettings.vue'

const endpoint = useMcpEndpointStore()
const settings = useSettingsStore()
const project = useMcpProjectStore()
const environments = useEnvironmentStore()
const slots = usePluginSlotsStore()
useFollowers([endpoint])

const folder = computed(() => environments.environment?.name)
watch(
  () => environments.environment?.path,
  () => void project.load(),
  { immediate: true }
)

const switchKeys = { extensions: 'mcpServerExtensions', inbox: 'mcpServerInbox', minimap: 'mcpServerMinimap' } as const

const servers = computed(() =>
  serverRows(endpoint.monitor, {
    extensions: settings.values.mcpServerExtensions,
    inbox: settings.values.mcpServerInbox,
    minimap: settings.values.mcpServerMinimap
  })
)

function toggle(server: McpServerName, on: boolean): void {
  settings.set(switchKeys[server], on)
}
</script>

<template>
  <SettingsMcpServer
    :endpoint="endpoint.state"
    :door="endpoint.door"
    :with-app="settings.values.mcpEndpointAutoStart"
    :port="settings.values.mcpEndpointPort"
    :token="endpoint.token"
    :windows="api.host.id === 'win32'"
    :servers="servers"
    :folder="folder"
    :project="project.status"
    :apply-project="project.apply"
    :stdio="slots.stdioSettings"
    @start="endpoint.start"
    @stop="endpoint.stop"
    @update:with-app="(on) => settings.set('mcpEndpointAutoStart', on)"
    @update:port="(port) => settings.set('mcpEndpointPort', port)"
    @renew="endpoint.renewToken"
    @toggle="toggle"
    @disconnect="endpoint.disconnect"
  >
    <template #access><AccessSettings v-if="folder" /><ClientTokenSettings v-if="folder" /></template>
  </SettingsMcpServer>
</template>
