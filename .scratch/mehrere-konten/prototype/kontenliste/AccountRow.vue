<script setup lang="ts">
/**
 * Eine Zeile der Kontenliste (mehrere-konten/05, Q7, Q13, Q17): Name und Ordner, Kontingentfenster, Kontozustand als
 * Wort und die Aktionen. Umbenennen geschieht in der Zeile; Entfernen fragt darunter nach oder lehnt ab, solange eine
 * Session des Kontos läuft. Das erste Konto lässt sich nur umbenennen, Codex und Ollama weder umbenennen noch
 * entfernen. Beim Bau: `src/renderer/src/components/settings/AccountRow.vue`.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import {
  accounts,
  cancelSignIn,
  confirmRemove,
  nameTaken,
  signIn,
  signOut,
  startRemove,
  startRename,
  submitRename,
  type Account
} from './daten'
import { accountTexts } from './texte'
import { accountName, quotaText, stateWord } from './woerter'

const props = defineProps<{ account: Account }>()
const t = useMessages()
const words = accountTexts()
const ui = computed(() => accounts.ui)
const editing = computed(() => ui.value.editing === props.account.id)
const removing = computed(() => ui.value.removing === props.account.id)
const signingIn = computed(() => ui.value.signingIn === props.account.id)
const taken = computed(() => editing.value && nameTaken(ui.value.editName, props.account.id))
const state = computed(() => (signingIn.value ? words.signingIn : stateWord(words, props.account)))
/** Ordner und Kontingentfenster in einer Zeile unter dem Namen; Ollama hat kein Konto. */
const detail = computed(() => {
  const quota = props.account.fixed === 'ollama' ? words.noAccount : quotaText(t.value, props.account)
  return [props.account.folder, quota].filter(Boolean).join(' · ')
})
const ollama = computed(() => props.account.fixed === 'ollama')
const canSignIn = computed(() => !ollama.value && props.account.state === 'signed-out')
const canSignOut = computed(() => !ollama.value && ['signed-in', 'limited'].includes(props.account.state))
const field = useTemplateRef<HTMLInputElement>('field')
const keep = useTemplateRef<HTMLButtonElement>('keep')

watch(editing, async (on) => {
  if (!on) return
  await nextTick()
  field.value?.select()
})
watch(removing, async (on) => {
  if (!on) return
  await nextTick()
  keep.value?.focus()
})

function closeRename(): void {
  accounts.ui.editing = null
}
</script>

<template>
  <li class="switch-row account-row" :data-account="account.id">
    <div class="switch-line">
      <span class="account-name">
        <input
          v-if="editing"
          ref="field"
          v-model="accounts.ui.editName"
          type="text"
          :aria-label="words.name"
          :aria-invalid="taken"
          @keydown.enter.prevent="submitRename()"
          @keydown.escape.stop="closeRename()"
        />
        <strong v-else>{{ accountName(words, account) }}</strong>
        <small v-if="taken" class="taken" role="status">{{ words.nameTaken }}</small>
        <small v-else class="account-detail">{{ detail }}</small>
      </span>
      <span class="account-state" role="status">{{ state }}</span>
      <span class="account-actions">
        <template v-if="editing">
          <button class="button quiet" type="button" @click="closeRename()">{{ t.sessionDialogs.cancel }}</button>
          <button class="button" type="button" :disabled="taken || !accounts.ui.editName.trim()" @click="submitRename()">
            {{ words.save }}
          </button>
        </template>
        <button v-else-if="signingIn" class="button quiet" type="button" @click="cancelSignIn()">
          {{ t.sessionDialogs.cancel }}
        </button>
        <template v-else>
          <button v-if="canSignIn" class="button" type="button" @click="signIn(account.id)">{{ words.signIn }}</button>
          <button v-if="canSignOut" class="button quiet" type="button" @click="signOut(account.id)">
            {{ words.signOut }}
          </button>
          <template v-if="!account.fixed">
            <button class="button quiet" type="button" @click="startRename(account.id)">{{ words.rename }}</button>
            <button v-if="!account.first" class="button quiet" type="button" @click="startRemove(account.id)">
              {{ words.remove }}
            </button>
          </template>
        </template>
      </span>
    </div>
    <div v-if="removing" class="settings-confirm" @keydown.escape.stop="accounts.ui.removing = null">
      <template v-if="account.running">
        <span role="alert">{{ words.removeRefused(account.name, account.running) }}</span>
        <button ref="keep" class="button quiet" type="button" @click="accounts.ui.removing = null">
          {{ words.close }}
        </button>
      </template>
      <template v-else>
        <span role="alert">{{ words.removeQuestion(account.name) }}</span>
        <button ref="keep" class="button quiet" type="button" @click="accounts.ui.removing = null">
          {{ t.sessionDialogs.cancel }}
        </button>
        <button class="button danger" type="button" @click="confirmRemove()">{{ words.remove }}</button>
      </template>
    </div>
  </li>
</template>

<style scoped>
.account-name {
  display: grid;
  min-width: 0;
}
.account-name strong {
  font-weight: 500;
  overflow-wrap: anywhere;
}
.account-name small {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
.account-name .taken {
  color: var(--red);
}
.account-name input {
  max-width: 24em;
}
.account-detail {
  font-variant-numeric: tabular-nums;
}
.account-state {
  white-space: nowrap;
}
.account-actions {
  display: flex;
  flex-wrap: nowrap;
  justify-content: flex-end;
  gap: 6px;
}
.settings-confirm {
  grid-column: 1 / -1;
}
@container settings (max-width: 720px) {
  .account-row .switch-line {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .account-state {
    max-width: 12em;
    white-space: normal;
    text-align: end;
  }
  .account-actions {
    flex-wrap: wrap;
    grid-column: 1 / -1;
    justify-content: flex-start;
  }
}
</style>
