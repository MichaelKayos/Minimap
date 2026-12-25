<script setup lang="ts">
/**
 * Die Rückfrage vor dem Entfernen unter einer Zeile der Kontenliste (mehrere-konten/06, Q13). Läuft noch eine Session des
 * Kontos, steht dort nach dem Bestätigen der Grund. Der Fokus beginnt auf „Abbrechen“.
 */
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import type { AccountView } from '../../../../shared/accounts/account'
import { useMessages } from '../../composables/use-i18n'
import { useAccountsStore } from '../../stores/accounts'

const props = defineProps<{ account: AccountView }>()
const emit = defineEmits<{ close: []; removed: [] }>()
const t = useMessages()
const words = computed(() => t.value.accounts)
const store = useAccountsStore()
const busy = ref(false)
const problem = ref<string>()
const keep = useTemplateRef<HTMLButtonElement>('keep')

onMounted(() => keep.value?.focus())

async function remove(): Promise<void> {
  busy.value = true
  const result = await store.remove(props.account.id)
  busy.value = false
  if ('removed' in result) return emit('removed')
  problem.value = result.running
    ? words.value.running(props.account.name, result.running)
    : words.value.reasons[result.reason]
  await nextTick()
  keep.value?.focus()
}
</script>

<template>
  <div class="settings-confirm account-remove" @keydown.escape.stop="emit('close')">
    <span role="alert">{{ problem ?? words.removeQuestion(account.name) }}</span>
    <button ref="keep" class="button quiet" type="button" @click="emit('close')">
      {{ problem ? words.close : t.sessionDialogs.cancel }}
    </button>
    <button v-if="!problem" class="button danger" type="button" :disabled="busy" @click="remove()">
      {{ words.remove }}
    </button>
  </div>
</template>

<style scoped>
.account-remove {
  grid-column: 1 / -1;
}
</style>
