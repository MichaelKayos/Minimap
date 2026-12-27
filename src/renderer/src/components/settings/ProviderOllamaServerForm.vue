<script setup lang="ts">
/**
 * Das Formular eines MCP-Servers im Abschnitt „Anbieter › Ollama“ (ollama-integration/11): Name, Geltung (nur mit
 * geöffnetem Ordner), Verbindung, dann Befehl mit Argumenten und Variablen je Zeile oder die URL. Prüft nichts selbst:
 * `save` gibt den Entwurf an `ProviderOllamaServers.vue`, das ihn prüft und `failure` zurückgibt.
 */
import { computed, reactive } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { DraftField, ServerDraft, ServerFailure } from '../../settings/ollama-servers'
import SettingsRow from './SettingsRow.vue'

const props = defineProps<{ draft: ServerDraft; withFolder: boolean; failure?: ServerFailure | undefined }>()
const emit = defineEmits<{ save: [draft: ServerDraft]; cancel: [] }>()
const t = useMessages()
const own = computed(() => t.value.providerSettings.ollamaSettings)
const draft = reactive({ ...props.draft })
/** Das falsche Feld: bei einem vergebenen Namen der Name. */
const wrong = computed<DraftField | undefined>(() =>
  props.failure?.reason === 'invalid' ? props.failure.field : props.failure && 'name'
)
const marked = (field: DraftField) => (wrong.value === field ? 'true' : undefined)
const failureText = computed(() => {
  const failure = props.failure
  if (!failure) return undefined
  return failure.reason === 'duplicate' ? own.value.failures.duplicate : own.value.failures.invalid[failure.field]
})
</script>

<template>
  <div class="server-form" role="group" :aria-label="own.server">
    <SettingsRow :label="own.name" setting="ollama-server-form-name">
      <input v-model="draft.name" class="server-name" type="text" :aria-invalid="marked('name')" />
    </SettingsRow>
    <SettingsRow v-if="withFolder" :label="own.scope" setting="ollama-server-form-scope">
      <select v-model="draft.scope" class="server-scope">
        <option value="folder">{{ t.settingsPage.folderScope }}</option>
        <option value="all">{{ t.settingsPage.allFolders }}</option>
      </select>
    </SettingsRow>
    <SettingsRow :label="own.transport" setting="ollama-server-form-type">
      <select v-model="draft.type" class="server-type">
        <option value="stdio">{{ own.stdio }}</option>
        <option value="http">{{ own.http }}</option>
      </select>
    </SettingsRow>
    <template v-if="draft.type === 'stdio'">
      <SettingsRow :label="own.command" setting="ollama-server-form-command">
        <input
          v-model="draft.command"
          class="server-command"
          :aria-invalid="marked('command')"
          type="text"
          spellcheck="false"
        />
      </SettingsRow>
      <SettingsRow :label="own.args" setting="ollama-server-form-args">
        <textarea v-model="draft.args" class="server-args" :aria-invalid="marked('args')" rows="3" spellcheck="false" />
      </SettingsRow>
      <SettingsRow :label="own.env" setting="ollama-server-form-env">
        <textarea v-model="draft.env" class="server-env" :aria-invalid="marked('env')" rows="2" spellcheck="false" />
      </SettingsRow>
    </template>
    <SettingsRow v-else :label="own.url" setting="ollama-server-form-url">
      <input v-model="draft.url" class="server-url" :aria-invalid="marked('url')" type="url" spellcheck="false" />
    </SettingsRow>
    <div class="server-actions">
      <span v-if="failureText" class="state error" role="alert">{{ failureText }}</span>
      <button type="button" class="button quiet cancel" @click="emit('cancel')">{{ own.cancel }}</button>
      <button type="button" class="button primary save" @click="emit('save', { ...draft })">{{ own.save }}</button>
    </div>
  </div>
</template>

<style scoped>
.server-form {
  margin: 6px 0;
  padding: 0 12px;
  background: var(--inset);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.server-form input[type='text'],
.server-form input[type='url'],
.server-form textarea {
  width: 320px;
  max-width: 100%;
  font-family: var(--mono);
}

.server-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 10px 0;
}

.server-actions .state.error {
  margin-right: auto;
  color: var(--red);
  font-size: var(--text-s);
}
</style>
