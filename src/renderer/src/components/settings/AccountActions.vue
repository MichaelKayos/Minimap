<script setup lang="ts">
/**
 * Die Aktionen einer Zeile der Kontenliste (mehrere-konten/06, 07): An- oder Abmelden, Umbenennen und, außer beim
 * ersten Konto, Entfernen. Das Konto von Codex (`fixed`) hat nur An- und Abmelden. `blocked`: Das An- oder Abmelden ist gesperrt; den Grund zeigt die Zeile unter `noteId`.
 */
import { computed, useTemplateRef } from 'vue'
import type { AccountView } from '../../../../shared/accounts/account'
import type { LoginAction } from '../../../../shared/accounts/login'
import { useMessages } from '../../composables/use-i18n'
import type { AccountForm } from './AccountRow.vue'

const props = defineProps<{
  account: AccountView
  login: LoginAction | undefined
  blocked: boolean
  noteId: string | undefined
}>()
const emit = defineEmits<{ open: [form: AccountForm] }>()
const t = useMessages()
const words = computed(() => t.value.accounts)
const loginWords = computed(() =>
  props.login === 'sign-in'
    ? { text: words.value.signIn, label: words.value.signInOf(props.account.name) }
    : { text: words.value.signOut, label: words.value.signOutOf(props.account.name) }
)
const buttons = {
  login: useTemplateRef<HTMLButtonElement>('login-button'),
  rename: useTemplateRef<HTMLButtonElement>('rename-button'),
  remove: useTemplateRef<HTMLButtonElement>('remove-button')
}

/** Der Fokus geht nach einem Formular an seinen Knopf zurück. */
defineExpose({ focus: (form: AccountForm) => buttons[form].value?.focus() })
</script>

<template>
  <button
    v-if="login"
    ref="login-button"
    class="button"
    :class="{ quiet: login === 'sign-out' }"
    type="button"
    :disabled="blocked"
    :aria-label="loginWords.label"
    :aria-describedby="noteId"
    @click="emit('open', 'login')"
  >
    {{ loginWords.text }}
  </button>
  <button
    v-if="!account.fixed"
    ref="rename-button"
    class="button quiet"
    type="button"
    :aria-label="words.renameOf(account.name)"
    @click="emit('open', 'rename')"
  >
    {{ words.rename }}
  </button>
  <button
    v-if="!account.first"
    ref="remove-button"
    class="button quiet"
    type="button"
    :aria-label="words.removeOf(account.name)"
    @click="emit('open', 'remove')"
  >
    {{ words.remove }}
  </button>
</template>
