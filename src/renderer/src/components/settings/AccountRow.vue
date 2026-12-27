<script setup lang="ts">
/**
 * Eine Zeile der Kontenliste (mehrere-konten/06, Q7, Q13; Entwurf aus mehrere-konten/05): Name, Ordner und
 * Kontingentfenster, Kontozustand als Wort und die Aktionen. Umbenennen geschieht in der Zeile, Entfernen fragt darunter
 * nach (`AccountRemove.vue`). Das erste Konto lässt sich nicht entfernen. „Anmelden …“ und „Abmelden …“ öffnen darunter
 * ein Terminal (mehrere-konten/07, `AccountLogin.vue`); kennt die CLI den Befehl nicht, ist der Knopf gesperrt, und der
 * Grund steht in der Zeile (D11).
 */
import { computed, nextTick, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import type { AccountView } from '../../../../shared/accounts/account'
import type { LoginAction } from '../../../../shared/accounts/login'
import { nameTaken } from '../../../../shared/accounts/register'
import { useMessages } from '../../composables/use-i18n'
import { loginActionOf, loginBlocked, stateWord } from '../../settings/accounts'
import { useAccountsStore } from '../../stores/accounts'
import AccountActions from './AccountActions.vue'
import AccountLogin from './AccountLogin.vue'
import AccountRemove from './AccountRemove.vue'

export type AccountForm = 'rename' | 'remove' | 'login'

const props = defineProps<{
  account: AccountView
  accounts: readonly AccountView[]
  quota: string
  form: AccountForm | undefined
}>()
const emit = defineEmits<{ open: [form: AccountForm]; close: []; removed: [] }>()
const t = useMessages()
const words = computed(() => t.value.accounts)
const store = useAccountsStore()
const problemId = useId()
const name = ref('')
const busy = ref(false)
const problem = ref<string>()
const field = useTemplateRef<HTMLInputElement>('field')
const actions = useTemplateRef<InstanceType<typeof AccountActions>>('actions')
const noteId = useId()

const action = computed(() => loginActionOf(props.account.state))
/** Was gerade im Terminal läuft; der Zustand der Zeile kann sich währenddessen ändern. */
const running = ref<LoginAction>()
const options = ref<Awaited<ReturnType<typeof store.loginOptions>>>()
const blocked = computed(() => loginBlocked(words.value, action.value, options.value))
/** Gesperrt auch, bis die Hilfe der CLI gelesen ist; einen Grund gibt es dann noch nicht. */
const locked = computed(() => !options.value || !!blocked.value)
const blockedNote = computed(() => (blocked.value ? noteId : undefined))
const methods = computed(() => (options.value && 'methods' in options.value ? options.value.methods : []))
const state = computed(() =>
  props.form === 'login' && running.value
    ? words.value.inTerminal[running.value]
    : stateWord(words.value, props.account.state)
)
const detail = computed(() => [props.account.folder, props.quota].filter(Boolean).join(' · '))
const taken = computed(() =>
  nameTaken(props.accounts, { provider: props.account.provider, name: name.value.trim() }, props.account.id)
)
const nameProblem = computed(() => (taken.value ? words.value.reasons['duplicate-name'] : problem.value))

watch(name, () => (problem.value = undefined))
watch(
  () => props.form,
  async (form, before) => {
    problem.value = undefined
    if (form === 'rename') name.value = props.account.name
    await nextTick()
    if (form === 'rename') {
      field.value?.focus()
      return field.value?.select()
    }
    if (form === 'remove') return
    // Nur ein Formular, das den Fokus mitnahm, gibt ihn seinem Knopf zurück.
    if (document.activeElement && document.activeElement !== document.body) return
    if (before) actions.value?.focus(before)
  }
)
onMounted(async () => (options.value = await store.loginOptions(props.account.id)))

function open(form: AccountForm): void {
  if (form === 'login') running.value = action.value
  emit('open', form)
}

async function rename(): Promise<void> {
  const wanted = name.value.trim()
  if (!wanted || taken.value || busy.value) return
  if (wanted === props.account.name) return emit('close')
  busy.value = true
  const result = await store.rename(props.account.id, wanted)
  busy.value = false
  if ('reason' in result) problem.value = words.value.reasons[result.reason]
  else emit('close')
}
</script>

<template>
  <li class="switch-row account-row" :data-account="account.id">
    <div class="switch-line">
      <span class="account-name">
        <input
          v-if="form === 'rename'"
          ref="field"
          v-model="name"
          type="text"
          maxlength="60"
          :aria-label="words.name"
          :aria-invalid="!!nameProblem"
          :aria-describedby="nameProblem && problemId"
          @keydown.enter.prevent="rename()"
          @keydown.escape.stop="emit('close')"
        />
        <strong v-else>{{ account.name }}</strong>
        <small v-if="form === 'rename' && nameProblem" :id="problemId" class="problem" role="status">{{
          nameProblem
        }}</small>
        <small v-else class="account-detail">{{ detail }}</small>
        <small v-if="blocked && !form" :id="noteId">{{ blocked }}</small>
      </span>
      <span class="account-state" role="status">{{ state }}</span>
      <span class="account-actions">
        <template v-if="form === 'rename'">
          <button class="button quiet" type="button" @click="emit('close')">{{ t.sessionDialogs.cancel }}</button>
          <button class="button" type="button" :disabled="busy || taken || !name.trim()" @click="rename()">
            {{ words.save }}
          </button>
        </template>
        <AccountActions
          v-else-if="form !== 'login'"
          ref="actions"
          :account="account"
          :login="action"
          :blocked="locked"
          :note-id="blockedNote"
          @open="open"
        />
      </span>
    </div>
    <AccountLogin
      v-if="form === 'login' && running"
      :account="account"
      :action="running"
      :methods="methods"
      @close="emit('close')"
    />
    <AccountRemove v-if="form === 'remove'" :account="account" @close="emit('close')" @removed="emit('removed')" />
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
.account-name .problem {
  color: var(--red);
}
.account-name input {
  max-width: 24em;
}
.account-detail {
  font-variant-numeric: tabular-nums;
}
.account-actions {
  display: flex;
  flex-wrap: nowrap;
  justify-content: flex-end;
  gap: 6px;
}
@container settings (max-width: 720px) {
  .account-row .switch-line {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .account-state {
    max-width: 12em;
    text-align: end;
  }
  .account-actions {
    flex-wrap: wrap;
    grid-column: 1 / -1;
    justify-content: flex-start;
  }
}
</style>
