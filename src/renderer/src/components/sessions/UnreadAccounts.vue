<script setup lang="ts">
/**
 * Eine ruhige Zeile über der Liste, solange die Sessions einzelner Konten nicht lesbar sind (mehrere-konten/03): Sie
 * fehlten sonst ohne ein Wort. Bei nur einem Konto gibt es keine Teilliste, dort steht der Fehler der Liste selbst.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useAccountsStore } from '../../stores/accounts'
import { useSessionsStore } from '../../stores/sessions'

const sessions = useSessionsStore()
const accounts = useAccountsStore()
const t = useMessages()
const names = computed(() => sessions.unreadAccounts.flatMap((id) => accounts.names.get(id) ?? []))
</script>

<template>
  <p v-if="names.length" class="unread-accounts" role="status">{{ t.accounts.unread(names) }}</p>
</template>

<style scoped>
.unread-accounts {
  margin: 0;
  padding: 4px var(--overview-padding, 16px);
  color: var(--muted);
  overflow-wrap: anywhere;
}
</style>
