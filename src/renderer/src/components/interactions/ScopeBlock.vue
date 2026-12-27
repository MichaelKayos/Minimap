<script setup lang="ts">
/**
 * Der Baustein `scope` im App-Rahmen (agent-driven-interactions/43, Q89): Auftragsrahmen mit drei Texten, Auftrag,
 * Grenzen und Abnahme. Grenzen dürfen leer bleiben. Jede Eingabe ist nur lokale Auswahl je Blatt; gesendet wird
 * über die Aktionen des Rahmens. Das Ergebnis ist nur Text und erteilt keine Rechte.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { SCOPE_FIELDS, type ScopeField } from '../../../../shared/interactions/quick/scope'
import { useMessages } from '../../composables/use-i18n'
import { useInteractionsStore } from '../../stores/interactions'
import TextField from './TextField.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const t = useMessages()
const store = useInteractionsStore()
const disabled = computed(() => props.locked || props.item.state !== 'pending')
const textOf = (field: ScopeField) => {
  const value = props.item.values?.[field]
  return typeof value === 'string' ? value : undefined
}
const pick = (field: ScopeField, value: string) => void store.select(props.item, { leafId: field, value })
</script>

<template>
  <div class="scope-block" data-test="block-scope">
    <TextField
      v-for="field in SCOPE_FIELDS"
      :key="field"
      :data-field="field"
      :label="t.interactions.plan[field]"
      :value="textOf(field)"
      :optional="field === 'exclude'"
      :disabled="disabled"
      @pick="(value) => pick(field, value)"
    />
  </div>
</template>

<style scoped>
.scope-block {
  display: grid;
  gap: 12px;
  min-width: 0;
}
</style>
