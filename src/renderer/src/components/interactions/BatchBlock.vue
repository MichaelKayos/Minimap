<script setup lang="ts">
/**
 * Der Baustein `batch` im App-Rahmen (agent-driven-interactions/44, Q89): Sammelreview. Jede Entscheidung ist nur
 * lokale Auswahl; gesendet wird über die Aktionen des Rahmens, erst wenn jeder Vorschlag eingeordnet ist.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { leavesOf } from '../../../../shared/interactions/quick/compose-tree'
import type { BatchLeaf } from '../../interactions/batch-view'
import { useInteractionsStore } from '../../stores/interactions'
import BatchField from './BatchField.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const store = useInteractionsStore()
const disabled = computed(() => props.locked || props.item.state !== 'pending')
const leaf = computed(() =>
  leavesOf(props.item.compose ?? []).find((entry): entry is BatchLeaf => entry.kind === 'batch')
)

const pick = (value: string[]) => leaf.value && void store.select(props.item, { leafId: leaf.value.id, value })
</script>

<template>
  <BatchField v-if="leaf" :leaf="leaf" :values="item.values" :disabled="disabled" @pick="pick" />
</template>
