<script setup lang="ts">
/**
 * Der Baustein `api` im App-Rahmen (agent-driven-interactions/54, Q89): der Endpunkt als Text, die Änderungen in der
 * Datensicht aus 37 (Vorher, Nachher, Verbraucher; nur Ansicht), darunter der Migrationsweg ohne Vorauswahl und ein
 * optionaler Hinweis. Alles ist nur lokale Auswahl je Blatt; gesendet wird über die Aktionen des Rahmens, erst mit
 * einem Weg. Der Endpunkt ist kein Link: Nichts hier ruft ihn auf, nichts ändert den Vertrag.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { API_FIELDS } from '../../../../shared/interactions/quick/api'
import { useMessages } from '../../composables/use-i18n'
import { apiDataset, apiLeafOf, policyOptions } from '../../interactions/api-view'
import { useInteractionsStore } from '../../stores/interactions'
import NativeBlockData from '../sessions/NativeBlockData.vue'
import ChoiceField from './ChoiceField.vue'
import TextField from './TextField.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const t = useMessages()
const words = computed(() => t.value.interactions.api)
const store = useInteractionsStore()
const disabled = computed(() => props.locked || props.item.state !== 'pending')
const leaf = computed(() => apiLeafOf(props.item.compose ?? []))
const dataset = computed(() => (leaf.value ? apiDataset(leaf.value, words.value) : undefined))
const textOf = (id: string): string | undefined => {
  const value = props.item.values?.[id]
  return typeof value === 'string' ? value : undefined
}

const pick = (leafId: string, value: string) => void store.select(props.item, { leafId, value })
</script>

<template>
  <div v-if="leaf && dataset" class="api-block" data-test="block-api">
    <p class="endpoint">
      <span class="name">{{ words.endpoint }}</span>
      <code data-test="api-endpoint">{{ leaf.endpoint }}</code>
    </p>
    <section class="changes" data-test="api-changes" :aria-label="words.changes">
      <NativeBlockData :block="dataset" plain />
    </section>
    <ChoiceField
      data-test="api-policy"
      :legend="words.policy"
      :options="policyOptions(words)"
      :value="textOf(leaf.id)"
      :disabled="disabled"
      @pick="pick(leaf.id, $event)"
    />
    <TextField
      :data-field="API_FIELDS.note"
      :label="words.note"
      :value="textOf(API_FIELDS.note)"
      optional
      :disabled="disabled"
      @pick="pick(API_FIELDS.note, $event)"
    />
  </div>
</template>

<style scoped>
.api-block,
.changes {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.changes {
  gap: 8px;
}

.endpoint {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  margin: 0;
  min-width: 0;
}

.name {
  color: var(--muted);
}

code {
  overflow-wrap: anywhere;
}
</style>
