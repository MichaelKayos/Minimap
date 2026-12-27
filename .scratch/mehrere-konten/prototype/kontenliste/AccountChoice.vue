<script setup lang="ts">
/**
 * Die Kontowahl im Startdialog (mehrere-konten/08, Q3, Q7, Q18): nur wenn der gewählte Anbieter mehr als ein Konto
 * hat. Vorbelegt ist das Standardkonto des Ordners, sonst das globale. Nicht bereite Konten stehen mit ihrem Zustand da
 * und sind nicht wählbar; ist das Standardkonto nicht bereit, bleibt es trotzdem vorbelegt und der Start gesperrt,
 * Minimap weicht nicht aus. Die Kontingentfenster stehen im Feld, in fester Reihenfolge, ohne Vorschlag (Q5, Q16).
 * Beim Bau: `src/renderer/src/components/dialogs/AccountChoice.vue` in `SessionTargetChoice.vue`.
 */
import { computed, ref, watch } from 'vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { accounts, byProvider, startable } from './daten'
import { accountTexts } from './texte'
import { quotaText, stateWord } from './woerter'

const emit = defineEmits<{ ready: [boolean] }>()
const t = useMessages()
const words = accountTexts()
const claude = computed(() => byProvider('claude'))
const preset = computed(() => accounts.defaults.folder ?? accounts.defaults.global)
const picked = ref(preset.value)
watch(preset, (id) => (picked.value = id))
const account = computed(() => claude.value.find((item) => item.id === picked.value))
const ready = computed(() => !!account.value && startable(account.value))
watch(ready, (value) => emit('ready', value), { immediate: true })

const label = (id: string): string => {
  const item = claude.value.find((entry) => entry.id === id)
  if (!item) return ''
  return startable(item) ? item.name : `${item.name} · ${stateWord(words, item)}`
}
/** Bereit: die Kontingentfenster; sonst steht der Zustand schon im Feld. */
const detail = computed(() => (account.value && ready.value ? quotaText(t.value, account.value) : ''))
</script>

<template>
  <label class="field account-choice">
    <span class="caption">{{ words.account }}</span>
    <select v-model="picked" class="session-account" name="session-account">
      <option
        v-for="item in claude"
        :key="item.id"
        :value="item.id"
        :disabled="!startable(item) && item.id !== preset"
      >
        {{ label(item.id) }}
      </option>
    </select>
    <small v-if="detail" role="status">{{ detail }}</small>
  </label>
</template>

<style scoped>
.account-choice select {
  width: 100%;
}
small {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
</style>
