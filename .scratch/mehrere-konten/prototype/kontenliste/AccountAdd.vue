<script setup lang="ts">
/**
 * „Konto hinzufügen …“ unter der Liste der Claude-Konten (mehrere-konten/06, Q2, Q9): Name und Ordner, vorgeschlagen
 * ist `~/.claude-<name>`, solange niemand den Ordner selbst ändert. Fehlt der Ordner, fragt Minimap, ob es ihn leer
 * anlegt; ein vorhandener wird übernommen, wie er ist. „Wählen …“ steht für den Ordnerdialog des Systems. Beim Bau:
 * `src/renderer/src/components/settings/AccountAdd.vue`.
 */
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useClickdummy } from '@clickdummy/kit'
import { accounts, nameTaken, submitAdd, suggestedFolder } from './daten'
import { accountTexts } from './texte'

const t = useMessages()
const words = accountTexts()
const { record } = useClickdummy()
const ui = computed(() => accounts.ui)
const taken = computed(() => nameTaken(ui.value.draftName))
const ownFolder = ref(false)
const nameField = useTemplateRef<HTMLInputElement>('name-field')
const keep = useTemplateRef<HTMLButtonElement>('keep')
const folder = computed(() => ui.value.draftFolder || suggestedFolder(ui.value.draftName))

watch(
  () => ui.value.draftName,
  (name) => {
    if (!ownFolder.value) accounts.ui.draftFolder = name.trim() ? suggestedFolder(name) : ''
  }
)
watch(
  () => ui.value.confirmFolder,
  async (on) => {
    if (!on) return
    await nextTick()
    keep.value?.focus()
  }
)
onMounted(() => nameField.value?.focus())

function choose(): void {
  record({ channel: 'dialog.choose-folder', payload: { start: '~' } })
  ownFolder.value = true
  accounts.ui.draftFolder = '~/.claude-test'
}
function cancel(): void {
  accounts.ui.adding = false
}
</script>

<template>
  <form class="account-add" @submit.prevent="submitAdd()" @keydown.escape.stop="cancel()">
    <div class="settings-fields">
      <label>
        <span>{{ words.name }}</span>
        <input ref="name-field" v-model="accounts.ui.draftName" type="text" autocomplete="off" :aria-invalid="taken" />
        <small v-if="taken" class="taken" role="status">{{ words.nameTaken }}</small>
      </label>
      <label>
        <span>{{ words.folder }}</span>
        <span class="folder">
          <input v-model="accounts.ui.draftFolder" type="text" autocomplete="off" @input="ownFolder = true" />
          <button class="button quiet" type="button" @click="choose()">{{ words.choose }}</button>
        </span>
      </label>
    </div>
    <div v-if="ui.confirmFolder" class="settings-confirm">
      <span role="alert">{{ words.createFolder(folder) }}</span>
      <button ref="keep" class="button quiet" type="button" @click="accounts.ui.confirmFolder = false">
        {{ t.sessionDialogs.cancel }}
      </button>
      <button class="button primary" type="submit">{{ words.createConfirm }}</button>
    </div>
    <div v-else class="actions">
      <button class="button quiet" type="button" @click="cancel()">{{ t.sessionDialogs.cancel }}</button>
      <button class="button primary" type="submit" :disabled="!ui.draftName.trim() || taken">
        {{ words.create }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.account-add {
  display: grid;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.settings-fields input,
.folder {
  box-sizing: border-box;
  width: min(100%, 24em);
}
.folder {
  display: flex;
  gap: 6px;
}
.folder input {
  flex: 1;
  width: auto;
  min-width: 0;
}
.taken {
  color: var(--red);
  font-size: var(--text-s);
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}
</style>
