<script setup lang="ts">
/**
 * An- oder Abmelden unter einer Zeile der Kontenliste (mehrere-konten/07, Q17, D14), mit dem Ablauf aus
 * `useAccountLogin`. Gelingt es, schließt sich der Teil von selbst, und die Zeile zeigt den neuen Zustand.
 */
import { computed, onMounted } from 'vue'
import type { AccountView } from '../../../../shared/accounts/account'
import type { LoginAction, LoginMethod } from '../../../../shared/accounts/login'
import { useAccountLogin } from '../../composables/use-account-login'
import { useMessages } from '../../composables/use-i18n'
import LoginTerminal from '../terminal/LoginTerminal.vue'

const props = defineProps<{ account: AccountView; action: LoginAction; methods: readonly LoginMethod[] }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const words = computed(() => t.value.accounts)
const { method, choosing, terminal, problem, begin, ended } = useAccountLogin(props, () => emit('close'))
onMounted(() => begin({ methods: [...props.methods], signOut: true }))
</script>

<template>
  <div class="account-login">
    <LoginTerminal v-if="terminal" :account="account.id" :action="action" :method="method" @ended="ended" />
    <div class="settings-confirm" @keydown.escape.stop="emit('close')">
      <span v-if="problem" role="alert">{{ problem }}</span>
      <span v-else-if="choosing">{{ words.methodQuestion }}</span>
      <span v-else></span>
      <button ref="close" class="button quiet" type="button" @click="emit('close')">
        {{ problem ? words.close : t.sessionDialogs.cancel }}
      </button>
      <template v-if="choosing">
        <button v-for="offered in methods" :key="offered" class="button" type="button" @click="method = offered">
          {{ words.methods[offered] }}
        </button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.account-login {
  grid-column: 1 / -1;
  min-width: 0;
}
</style>
