<script setup lang="ts">
/** Die Migration der Inbox von V1 auf V2. Den Einstieg gibt das Menü der Kopfzeile (app-rahmen/88, Entscheidung 13). */
import { ref, computed } from 'vue'
import type { MigrationResult } from '../../../../shared/agent-inbox/migration'
import { useMessages } from '../../composables/use-i18n'
import { useInboxViewStore } from '../../stores/inbox-view'
import ModalDialog from '../ui/ModalDialog.vue'
const memory = useInboxViewStore()
const t = useMessages()
const words = computed(() => t.value.inbox.view)
const result = ref<MigrationResult>()
const busy = ref(false)
const preview = computed(() =>
  result.value && 'state' in result.value && result.value.state === 'preview' ? result.value : undefined
)
async function run(action: 'preview' | 'abort' | 'confirm') {
  if (busy.value) return
  const token = preview.value?.token
  if (action !== 'preview' && !token) return
  busy.value = true
  result.value = await memory.migrate(action === 'preview' ? { action } : { action, token: token! })
  busy.value = false
}
defineExpose({ open: () => run('preview') })
</script>
<template>
  <span v-if="result && 'reason' in result" class="migration-notice" role="alert">{{
    words.errors[result.reason]
  }}</span>
  <span v-else-if="result?.state === 'migrated'" class="migration-notice" role="status">{{ words.migrated }}</span>
  <ModalDialog
    v-if="preview"
    class="modal-dialog migration"
    :busy="busy"
    aria-labelledby="migration-title"
    return-focus
    @close="run('abort')"
  >
    <h1 id="migration-title">{{ words.migration }}</h1>
    <dl>
      <dt>{{ t.inbox.chats }}</dt>
      <dd>{{ preview.threads }}</dd>
      <dt>{{ words.messages }}</dt>
      <dd>{{ preview.messages }}</dd>
      <dt>{{ t.inbox.agents }}</dt>
      <dd>{{ preview.profiles }}</dd>
      <dt>{{ words.legacy }}</dt>
      <dd>{{ preview.legacyDocuments }}</dd>
      <dt>{{ words.questions }}</dt>
      <dd>{{ preview.openQuestions.length }}</dd>
      <dt>{{ words.running }}</dt>
      <dd>{{ preview.running.length }}</dd>
      <dt>{{ words.orphans }}</dt>
      <dd>{{ preview.orphaned.length }}</dd>
    </dl>
    <p v-if="preview.missingJournal" class="warning">{{ words.missing }}</p>
    <footer>
      <button class="button" :disabled="busy" @click="run('abort')">{{ words.cancel }}</button>
      <button class="button primary" :disabled="busy || !!preview.running.length" @click="run('confirm')">
        {{ words.confirm }}
      </button>
    </footer>
  </ModalDialog>
</template>
<style scoped>
.migration-notice {
  color: var(--muted);
  font-size: var(--text-m);
}
.migration {
  padding: 18px;
  width: min(460px, calc(100vw - 24px));
}
h1 {
  margin: 0;
  font-size: var(--text-l);
}
.warning {
  color: var(--amber);
}
dl {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
}
dd {
  font-variant-numeric: tabular-nums;
  text-align: right;
}
footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
