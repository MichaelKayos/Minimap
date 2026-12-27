<script setup lang="ts">
/**
 * Die MCP-Konfiguration der Inbox ohne laufende App (stdio): der Eintrag `inbox --environment <ordner>` nur zum
 * Kopieren (nie in eine Projektdatei geschrieben, mcp-server Q12) und „Verbindung prüfen“
 * (`src/main/ipc/routes/inbox-access.ts`). Seit mcp-server/09 ein Teil des Abschnitts *Ohne laufende App (stdio)* der
 * Gruppe „MCP-Server“ (`stdioSettings` im Renderer-Teil der Inbox); die Liste „Zugriffe“ bleibt in den
 * Inbox-Einstellungen (Q28).
 */
import { computed, onMounted, ref } from 'vue'
import type { InboxConfigurationResult } from '../../../../shared/agent-inbox/project-setup'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useInboxAccess } from '../../stores/inbox-access'

const access = useInboxAccess()
const t = useMessages()
const words = computed(() => t.value.inboxAccess.setup)
const config = ref<Extract<InboxConfigurationResult, { value: unknown }>['value']>()
const busy = ref(false)
const notice = ref('')
async function refresh(verify: boolean) {
  if (busy.value) return
  busy.value = true
  notice.value = ''
  const result = await access.configuration(verify)
  busy.value = false
  if ('reason' in result) notice.value = words.value.unavailable
  else {
    config.value = result.value
    if (verify)
      notice.value = result.value.verified && result.value.installed ? words.value.verified : words.value.coordinator
  }
}
async function copy() {
  if (!config.value) return
  const copied = await api.clipboard.writeText(config.value.configuration).catch(() => ({ ok: false }))
  notice.value = copied.ok ? words.value.copied : words.value.copyError
}
onMounted(() => refresh(false))
</script>
<template>
  <section :aria-busy="busy">
    <h4>{{ words.configuration }}</h4>
    <template v-if="config">
      <p>{{ words.environment }} · {{ config.environment }}</p>
      <pre>{{ config.configuration }}</pre>
      <p v-if="!config.installed">{{ words.missing }}</p>
    </template>
    <div class="actions">
      <button class="button" data-copy :disabled="busy || !config" @click="copy">{{ words.copy }}</button>
      <button class="button" data-verify :disabled="busy" @click="refresh(true)">{{ words.verify }}</button>
    </div>
    <p v-if="notice" role="status">{{ notice }}</p>
  </section>
</template>
<style scoped>
h4 {
  margin: 8px 0;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
  font-size: var(--text-base);
}
p {
  color: var(--muted);
  overflow-wrap: anywhere;
  font-size: var(--text-m);
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: var(--text-s)/1.6 var(--mono);
  user-select: text;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--inset);
}
.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
