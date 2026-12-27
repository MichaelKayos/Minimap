<script setup lang="ts">
/**
 * „Austausch und globale Vorlagen“ der Inbox: Unterabschnitt von Allgemein auf der Seite Einstellungen, für alle Ordner
 * (app-rahmen/85, Entscheidung 14). Die Überschrift mit der Geltung setzt der Abschnitt; die Felder stehen als Zeilen.
 */
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { exchangeKinds, type ExchangeAction, type ExchangeResult } from '../../../../shared/agent-inbox/exchange'
import { useMessages } from '../../composables/use-i18n'
import { useInboxStore } from '../../stores/inbox'
import { useInboxExchange } from '../../stores/inbox-exchange'
import SettingsRow from '../settings/SettingsRow.vue'
import InboxExchangePreview from './InboxExchangePreview.vue'

const store = useInboxStore()
const service = useInboxExchange()
const messages = useMessages()
const text = computed(() => messages.value.inboxExchange)
const kind = ref<ExchangeAction['kind']>('markdown')
const id = ref('')
const path = ref('')
const status = ref('')
const busy = ref(false)
const templates = shallowRef<Extract<ExchangeResult, { state: 'templates' }>['items']>([])
const preview = shallowRef<Extract<ExchangeResult, { state: 'preview' }>>()
const profiles = computed(() => kind.value === 'share' || kind.value === 'activate')
const list = computed(() => {
  if (kind.value === 'share') return store.snapshot.profiles
  if (kind.value === 'activate') return templates.value
  return store.snapshot.threads.map((thread) => ({ id: thread.id, name: thread.title }))
})
const field = computed(() =>
  kind.value === 'share'
    ? text.value.profile
    : kind.value === 'activate'
      ? text.value.template
      : text.value.conversation
)
const disabled = computed(
  () => busy.value || (kind.value !== 'import' && !id.value) || (!profiles.value && !path.value.trim())
)
watch(kind, () => {
  id.value = ''
  path.value = ''
  status.value = ''
})
async function refresh() {
  const result = await service.run({ kind: 'templates' })
  if ('state' in result && result.state === 'templates') templates.value = result.items
  else status.value = text.value.errors.unavailable
}
function command(): ExchangeAction {
  const action = kind.value
  if (action === 'import') return { kind: action, path: path.value.trim() }
  if (action === 'activate' || action === 'share') return { kind: action, id: id.value }
  return { kind: action, threadId: id.value, path: path.value.trim() }
}
async function run() {
  if (disabled.value) return
  busy.value = true
  status.value = ''
  const result = await service.run({ ...command(), token: preview.value?.token })
  preview.value = undefined
  if ('reason' in result) status.value = text.value.errors[result.reason]
  else if (result.state === 'preview') preview.value = result
  else if (result.state === 'done') {
    status.value = text.value.done
    if (profiles.value) await refresh()
  }
  busy.value = false
}
onMounted(refresh)
</script>
<template>
  <SettingsRow :label="text.action" setting="exchange-action">
    <select v-model="kind" name="exchange-action" data-exchange :disabled="busy">
      <option v-for="action in exchangeKinds" :key="action" :value="action">{{ text.kinds[action] }}</option>
    </select>
  </SettingsRow>
  <SettingsRow v-if="kind !== 'import'" :label="field" setting="exchange-entry">
    <select v-model="id" name="exchange-entry" :disabled="busy || !list.length">
      <option value="" disabled>{{ list.length ? text.choose : text.empty }}</option>
      <option v-for="entry in list" :key="entry.id" :value="entry.id">{{ entry.name }}</option>
    </select>
  </SettingsRow>
  <SettingsRow v-if="!profiles" :label="kind === 'markdown' ? text.file : text.folder" setting="exchange-path">
    <input v-model="path" name="exchange-path" data-exchange-path type="text" :disabled="busy" />
  </SettingsRow>
  <div class="control-row exchange-run">
    <button class="button" type="button" data-exchange-preview :disabled="disabled" @click="run">
      {{ text.preview }}
    </button>
    <span v-if="status" role="status">{{ status }}</span>
  </div>
  <InboxExchangePreview
    v-if="preview"
    :busy="busy"
    :preview="preview"
    :kind="kind"
    :profiles="profiles"
    :path="path"
    @close="preview = undefined"
    @confirm="run"
  />
</template>
<style scoped>
.exchange-run {
  margin-top: 12px;
}
</style>
