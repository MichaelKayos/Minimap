<script setup lang="ts">
/**
 * Eigene MCP-Server im Abschnitt „Anbieter › Ollama“ (ollama-integration/11, G12, G23): die Server dieses Ordners vor
 * denen für alle Ordner, je Server eine Zeile mit Geltung als Wort und Befehl oder URL; hinzufügen, bearbeiten und
 * entfernen im Formular (`ProviderOllamaServerForm.vue`). Gespeichert wird sofort in `ollamaMcpServers` und
 * `ollamaFolderMcpServers`; ein Eintrag gilt ab dem nächsten Lauf. Nie aus `.mcp.json`.
 */
import { computed, ref } from 'vue'
import type { McpServer } from '../../../../shared/local-agent/mcp-servers'
import { useMessages } from '../../composables/use-i18n'
import {
  draftOf,
  emptyDraft,
  serverOf,
  serverSummary,
  withFolderServers,
  withServer,
  withoutServer,
  type ServerDraft,
  type ServerScope
} from '../../settings/ollama-servers'
import { useEnvironmentStore } from '../../stores/environment'
import { useSettingsStore } from '../../stores/settings'
import ProviderOllamaServerForm from './ProviderOllamaServerForm.vue'
import SettingsRow from './SettingsRow.vue'

interface Listed {
  server: McpServer
  scope: ServerScope
}

const t = useMessages()
const own = computed(() => t.value.providerSettings.ollamaSettings)
const settings = useSettingsStore()
const environments = useEnvironmentStore()
const folder = computed(() => environments.environment?.path)

function listOf(scope: ServerScope): readonly McpServer[] {
  if (scope === 'all') return settings.values.ollamaMcpServers
  return (folder.value && settings.values.ollamaFolderMcpServers[folder.value]) || []
}
const listed = computed<Listed[]>(() => [
  ...(folder.value ? listOf('folder').map((server) => ({ server, scope: 'folder' as const })) : []),
  ...listOf('all').map((server) => ({ server, scope: 'all' as const }))
])

function write(scope: ServerScope, list: readonly McpServer[]): void {
  if (scope === 'all') settings.set('ollamaMcpServers', [...list])
  else if (folder.value)
    settings.set(
      'ollamaFolderMcpServers',
      withFolderServers(settings.values.ollamaFolderMcpServers, folder.value, list)
    )
}

/** Was das Formular gerade bearbeitet: einen neuen Server, oder einen vorhandenen (`replacing`). */
const editing = ref<{ draft: ServerDraft; replacing?: Listed }>()
const failure = ref<'invalid' | 'duplicate'>()
const keyOf = (item: Listed) => `${item.scope}:${item.server.name}`
const editingKey = computed(() => editing.value?.replacing && keyOf(editing.value.replacing))

function open(next: { draft: ServerDraft; replacing?: Listed }): void {
  editing.value = next
  failure.value = undefined
}
const add = () => open({ draft: emptyDraft(folder.value ? 'folder' : 'all') })
const edit = (item: Listed) => open({ draft: draftOf(item.server, item.scope), replacing: item })
const remove = (item: Listed) => write(item.scope, withoutServer(listOf(item.scope), item.server.name))

function save(draft: ServerDraft): void {
  const read = serverOf(draft)
  if ('reason' in read) {
    failure.value = read.reason
    return
  }
  const before = editing.value?.replacing
  const moved = before && before.scope !== draft.scope
  const next = withServer(listOf(draft.scope), read.value, moved ? undefined : before?.server.name)
  if ('reason' in next) {
    failure.value = next.reason
    return
  }
  if (before && moved) write(before.scope, withoutServer(listOf(before.scope), before.server.name))
  write(draft.scope, next.value)
  editing.value = undefined
}
</script>

<template>
  <h2 class="with-action" data-setting="ollama-servers">
    {{ own.servers }}
    <span class="heading-end">
      <button type="button" class="button quiet add-server" :disabled="!!editing" @click="add">
        {{ own.addServer }}
      </button>
    </span>
  </h2>
  <template v-for="item in listed" :key="keyOf(item)">
    <ProviderOllamaServerForm
      v-if="editing && editingKey === keyOf(item)"
      :draft="editing.draft"
      :with-folder="!!folder"
      :failure="failure"
      @save="save"
      @cancel="editing = undefined"
    />
    <SettingsRow v-else :label="item.server.name" :setting="`ollama-server-${keyOf(item)}`" :scope="item.scope" group>
      <span class="state summary" :title="serverSummary(item.server)">{{ serverSummary(item.server) }}</span>
      <button type="button" class="button quiet edit" :disabled="!!editing" @click="edit(item)">{{ own.edit }}</button>
      <button type="button" class="button quiet remove" :disabled="!!editing" @click="remove(item)">
        {{ own.remove }}
      </button>
    </SettingsRow>
  </template>
  <ProviderOllamaServerForm
    v-if="editing && !editing.replacing"
    :draft="editing.draft"
    :with-folder="!!folder"
    :failure="failure"
    @save="save"
    @cancel="editing = undefined"
  />
</template>

<style scoped>
.summary {
  overflow: hidden;
  min-width: 0;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--mono);
}
</style>
