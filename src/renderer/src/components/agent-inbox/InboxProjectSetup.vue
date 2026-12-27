<script setup lang="ts">
/**
 * „Projekt einrichten“ der Inbox: Vorschau, Auswahl und Ergebnis. Den Einstieg gibt das Menü der Kopfzeile
 * (app-rahmen/88, Plan Entscheidung 13); die Komponente zeigt Dialog und Ergebniswort.
 */
import { computed, ref } from 'vue'
import { setupGroups, type InboxSetupGroup, type InboxSetupResult } from '../../../../shared/agent-inbox/project-setup'
import { useMessages } from '../../composables/use-i18n'
import { useInboxAccess } from '../../stores/inbox-access'
import InboxSetupFiles from './InboxSetupFiles.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const messages = useMessages()
const words = computed(() => messages.value.inboxAccess.setup)
const access = useInboxAccess()
const plan = ref<Extract<InboxSetupResult, { state: 'preview' }>>()
const notice = ref('')
const busy = ref(false)
const removal = ref(false)
const selected = ref<InboxSetupGroup[]>([])

const groups = computed(() =>
  setupGroups
    .map((group) => {
      const files = plan.value?.files.filter((file) => file.group === group) ?? []
      const managed = files.some((file) => file.status === 'managed')
      const available = files.some((file) => file.status === 'missing' || file.status === 'append')
      return { group, files, available, managed, disabled: busy.value || !(removal.value ? managed : available) }
    })
    .filter((item) => item.files.length)
)
const removable = computed(() => groups.value.some((item) => item.managed))
const canRemove = computed(() => !removal.value && removable.value)
const title = computed(() => (removal.value ? words.value.remove : words.value.project))
const submitLabel = computed(() => (removal.value ? words.value.remove : words.value.apply))

function choose(remove: boolean) {
  removal.value = remove
  selected.value = remove
    ? []
    : groups.value
        .filter((item) => item.available && item.group !== 'profiles' && item.group !== 'ignore')
        .map((item) => item.group)
}
async function preview() {
  if (busy.value) return
  busy.value = true
  notice.value = ''
  const result = await access.setup({ action: 'preview' })
  busy.value = false
  if ('reason' in result) notice.value = words.value[result.reason]
  else if (result.state === 'preview') {
    plan.value = result
    choose(false)
  }
}
async function apply() {
  if (busy.value || !plan.value || !selected.value.length) return
  busy.value = true
  const result = await access.setup({
    action: removal.value ? 'revoke' : 'install',
    token: plan.value.token,
    groups: selected.value
  })
  busy.value = false
  plan.value = undefined
  if ('reason' in result) notice.value = words.value[result.reason]
  else if (result.state === 'done')
    notice.value = removal.value ? words.value.removed(result.count) : words.value.saved(result.count)
}
defineExpose({ open: preview })
</script>

<template>
  <span v-if="notice" class="setup-notice" role="status">{{ notice }}</span>
  <ModalDialog
    v-if="plan"
    class="modal-dialog inbox-setup"
    :busy="busy"
    aria-labelledby="setup-title"
    return-focus
    @close="plan = undefined"
  >
    <h1 id="setup-title">{{ title }}</h1>
    <div class="choices">
      <div v-for="item in groups" :key="item.group" class="group">
        <label
          ><input v-model="selected" type="checkbox" :value="item.group" :disabled="item.disabled" />{{
            words.groups[item.group]
          }}</label
        >
        <InboxSetupFiles :files="item.files" />
      </div>
    </div>
    <footer class="control-row">
      <button v-if="canRemove" class="button quiet" :disabled="busy" @click="choose(true)">
        {{ words.revoke }}
      </button>
      <button class="button" :disabled="busy" @click="plan = undefined">{{ words.cancel }}</button>
      <button
        class="button"
        :class="removal ? 'danger' : 'primary'"
        data-install
        :disabled="busy || !selected.length"
        @click="apply"
      >
        {{ submitLabel }}
      </button>
    </footer>
  </ModalDialog>
</template>

<style scoped>
.setup-notice {
  color: var(--muted);
  font-size: var(--text-m);
}
.inbox-setup {
  width: min(640px, calc(100vw - 24px));
  max-height: calc(100vh - 32px);
  padding: 0;
}
.inbox-setup[open] {
  display: flex;
  flex-direction: column;
}
h1,
footer {
  margin: 0;
  padding: 16px 20px;
  font-size: var(--text-l);
}
.choices {
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  background: var(--base);
  padding-inline: 20px;
  border-block: 1px solid var(--line);
}
.group {
  padding: 12px 0;
}
.group + .group {
  border-top: 1px solid var(--line);
}
label {
  display: flex;
  gap: 8px;
  align-items: center;
  font-weight: 600;
  min-height: 32px;
}
footer {
  justify-content: flex-end;
  font-size: var(--text-base);
}
footer .quiet {
  margin-inline-end: auto;
}
</style>
