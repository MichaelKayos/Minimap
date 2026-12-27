<script setup lang="ts">
/**
 * Das Anmelden des gewählten Kontos im Startdialog (mehrere-konten/08, Q18, D14), mit demselben Ablauf wie in der
 * Kontenliste (`useAccountLogin`). `done` kommt mit dem danach gelesenen
 * Zustand, der allein entscheidet, ob der Start weitergeht. Schließt der Teil, endet der Befehl.
 */
import { computed, onMounted } from 'vue'
import type { AccountState, AccountView } from '../../../../shared/accounts/account'
import { useAccountLogin } from '../../composables/use-account-login'
import { useMessages } from '../../composables/use-i18n'
import { useAccountsStore } from '../../stores/accounts'
import LoginTerminal from '../terminal/LoginTerminal.vue'

const props = defineProps<{ account: AccountView }>()
const emit = defineEmits<{ done: [state: AccountState | undefined]; cancel: [] }>()
const t = useMessages()
const words = computed(() => t.value.accounts)
const { methods, method, choosing, terminal, problem, begin, ended } = useAccountLogin(
  { account: props.account, action: 'sign-in' },
  (state) => emit('done', state)
)
onMounted(async () => begin(await useAccountsStore().loginOptions(props.account.id)))
</script>

<template>
  <section class="account-sign-in" :aria-label="words.signInOf(account.name)">
    <LoginTerminal v-if="terminal" :account="account.id" action="sign-in" :method="method" @ended="ended" />
    <div class="row">
      <span v-if="problem" role="alert">{{ problem }}</span>
      <template v-else-if="choosing">
        <span>{{ words.methodQuestion }}</span>
        <button v-for="offered in methods" :key="offered" class="button" type="button" @click="method = offered">
          {{ words.methods[offered] }}
        </button>
      </template>
      <button ref="close" class="button quiet" type="button" @click="emit('cancel')">
        {{ problem ? words.close : words.cancelSignIn }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.account-sign-in {
  display: grid;
  gap: 8px;
  min-width: 0;
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.row > span {
  flex: 1;
}
[role='alert'] {
  color: var(--red);
}
</style>
