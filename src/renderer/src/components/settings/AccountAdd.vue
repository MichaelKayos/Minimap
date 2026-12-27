<script setup lang="ts">
/**
 * „Konto hinzufügen …“ unter der Kontenliste (mehrere-konten/06, Q2, Q9; Entwurf aus mehrere-konten/05): Name und Ordner,
 * vorgeschlagen ist `~/.claude-<name>`, solange niemand den Ordner selbst ändert. Fehlt der Ordner, fragt Minimap, ob es
 * ihn leer anlegt; ein vorhandener wird übernommen, wie er ist. Jeder Grund steht an dem Feld, zu dem er gehört.
 */
import { computed, nextTick, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import type { AccountReason, AccountView } from '../../../../shared/accounts/account'
import { nameTaken } from '../../../../shared/accounts/register'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { reportError } from '../../errors/report-error'
import { fieldOf, suggestedFolder } from '../../settings/accounts'
import { useAccountsStore } from '../../stores/accounts'

const props = defineProps<{ accounts: readonly AccountView[] }>()
const emit = defineEmits<{ added: [id: AccountView['id']]; cancel: [] }>()
const t = useMessages()
const words = computed(() => t.value.accounts)
const store = useAccountsStore()
const id = useId()
const name = ref('')
const folder = ref('')
const ownFolder = ref(false)
/** Der Ordner fehlt: Minimap fragt, ob es ihn leer anlegt. */
const confirming = ref(false)
const busy = ref(false)
const reason = ref<AccountReason>()
const nameField = useTemplateRef<HTMLInputElement>('name-field')
const folderField = useTemplateRef<HTMLInputElement>('folder-field')
const keep = useTemplateRef<HTMLButtonElement>('keep')

const taken = computed(() => nameTaken(props.accounts, { provider: 'claude', name: name.value.trim() }))
const problems = computed(() => {
  const at = reason.value && fieldOf(reason.value)
  const text = reason.value && words.value.reasons[reason.value]
  return {
    name: taken.value ? words.value.reasons['duplicate-name'] : at === 'name' ? text : undefined,
    folder: at === 'folder' ? text : undefined,
    form: at === 'form' ? text : undefined
  }
})
const incomplete = computed(() => !name.value.trim() || !folder.value.trim() || taken.value)

watch(name, (typed) => {
  if (!ownFolder.value) folder.value = suggestedFolder(typed)
})
watch([name, folder], () => {
  reason.value = undefined
  confirming.value = false
})
onMounted(() => nameField.value?.focus())

async function choose(): Promise<void> {
  const chosen = await api.accounts.chooseFolder().catch((error) => reportError('Ordner wählen', error))
  if (!chosen || 'reason' in chosen) return
  ownFolder.value = true
  folder.value = chosen.folder
}
async function submit(): Promise<void> {
  if (incomplete.value || busy.value) return
  busy.value = true
  const input = { name: name.value.trim(), folder: folder.value.trim(), create: confirming.value }
  const result = await store.add(input)
  busy.value = false
  if ('account' in result) return emit('added', result.account.id)
  confirming.value = result.reason === 'folder-missing'
  reason.value = confirming.value ? undefined : result.reason
  await nextTick()
  if (confirming.value) keep.value?.focus()
}
async function keepEditing(): Promise<void> {
  confirming.value = false
  await nextTick()
  folderField.value?.focus()
}
</script>

<template>
  <form class="account-add" @submit.prevent="submit()" @keydown.escape.stop="emit('cancel')">
    <div class="settings-fields">
      <label>
        <span>{{ words.name }}</span>
        <input
          ref="name-field"
          v-model="name"
          type="text"
          autocomplete="off"
          maxlength="60"
          :readonly="busy"
          :aria-label="words.name"
          :aria-invalid="!!problems.name"
          :aria-describedby="problems.name && `${id}-name`"
        />
        <small v-if="problems.name" :id="`${id}-name`" class="problem" role="status">{{ problems.name }}</small>
      </label>
      <label>
        <span>{{ words.folder }}</span>
        <span class="folder">
          <input
            ref="folder-field"
            v-model="folder"
            type="text"
            autocomplete="off"
            spellcheck="false"
            maxlength="4096"
            :readonly="busy"
            :aria-label="words.folder"
            :aria-invalid="!!problems.folder"
            :aria-describedby="problems.folder && `${id}-folder`"
            @input="ownFolder = true"
          />
          <button class="button quiet" type="button" :disabled="busy" @click="choose()">{{ words.choose }}</button>
        </span>
        <small v-if="problems.folder" :id="`${id}-folder`" class="problem" role="status">{{ problems.folder }}</small>
      </label>
    </div>
    <div v-if="confirming" class="settings-confirm">
      <span role="alert">{{ words.createFolder(folder.trim()) }}</span>
      <button ref="keep" class="button quiet" type="button" @click="keepEditing()">
        {{ t.sessionDialogs.cancel }}
      </button>
      <button class="button primary" type="submit" :disabled="busy">{{ words.createConfirm }}</button>
    </div>
    <div v-else class="actions">
      <span v-if="problems.form" class="problem" role="alert">{{ problems.form }}</span>
      <button class="button quiet" type="button" @click="emit('cancel')">{{ t.sessionDialogs.cancel }}</button>
      <button class="button primary" type="submit" :disabled="incomplete || busy">{{ words.create }}</button>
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
.problem {
  color: var(--red);
  font-size: var(--text-s);
}
.settings-fields .problem {
  flex-basis: 100%;
  text-align: end;
}
.actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}
</style>
