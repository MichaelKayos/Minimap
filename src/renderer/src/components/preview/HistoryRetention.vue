<script setup lang="ts">
/**
 * Die Aufbewahrung der Lokalen Historie im Dialog „Lokale Historie“ (`DocumentHistory.vue`, app-rahmen/75). Die
 * Eingabe gilt erst mit „Übernehmen“; ohne ungespeicherte Eingabe folgt das Formular einem anderswo geänderten
 * `markdownHistory`. Die Seite Einstellungen zeigt dieselben Grenzen als eigene Zeilen ohne „Übernehmen“
 * (`SettingsDocumentsSection.vue`, app-rahmen/85).
 */
import { computed, ref, watch } from 'vue'
import { followedPolicy } from '../../preview/history-retention'
import { useMessages } from '../../composables/use-i18n'
import { useSettingsStore } from '../../stores/settings'

/** `busy`: Der Dialog liest gerade. `note`: der Satz zu den Grenzen, nur im Dialog. */
defineProps<{ busy?: boolean; note?: boolean }>()
const emit = defineEmits<{ applied: [] }>()

const t = useMessages()
const labels = computed(() => t.value.files.history)
const settings = useSettingsStore()
/** Der zuletzt übernommene Stand; weicht die Eingabe davon ab, ist sie ungespeichert. */
let synced = { ...settings.values.markdownHistory }
const policy = ref({ ...synced })

watch(
  () => settings.values.markdownHistory,
  (stored) => {
    policy.value = followedPolicy(policy.value, synced, stored)
    synced = { ...stored }
  }
)

function apply(): void {
  settings.set('markdownHistory', { ...policy.value })
  emit('applied')
}
</script>

<template>
  <form class="retention" @submit.prevent="apply">
    <label><input class="history-enabled" type="checkbox" v-model="policy.enabled" />{{ labels.enabled }}</label>
    <label>{{ labels.days }}<input type="number" required min="1" max="3650" v-model.number="policy.days" /></label>
    <label
      >{{ labels.perFile }}<input type="number" required min="1" max="500" v-model.number="policy.perFile"
    /></label>
    <label>{{ labels.mib }}<input type="number" required min="1" max="4096" v-model.number="policy.mib" /></label>
    <p v-if="note">{{ labels.retention }}</p>
    <button class="button" type="submit" :disabled="busy">{{ labels.apply }}</button>
  </form>
</template>

<style scoped>
.retention {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.retention p {
  margin: 0 0 10px;
}

label {
  display: flex;
  gap: 6px;
  align-items: center;
}

input[type='number'] {
  width: 6em;
}
</style>
