<script setup lang="ts">
/**
 * Der Baustein `impact` im App-Rahmen (agent-driven-interactions/58, Q89): die geänderte Stelle wählen (Liste oder
 * Klick in die Zeichnung, ohne Vorauswahl), die Abhängigkeiten im Layout der C4-Sichten aus 50 sehen und unter den
 * erreichbaren Elementen die Prüfbereiche markieren. Jede Änderung ersetzt den ganzen lokalen Entwurf (`select` mit
 * `values`), damit ein Wechsel des Ausgangspunkts nicht erreichbare Bereiche in einem Schritt entfernt. Gesendet wird
 * über die Aktionen des Rahmens; nichts hier startet einen Test.
 */
import { computed, useId } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { IMPACT_FIELDS } from '../../../../shared/interactions/quick/impact'
import type { ComposeLeaf } from '../../../../shared/interactions/quick/compose-tree'
import { useMessages } from '../../composables/use-i18n'
import { draftOf, impactLeafOf, impactRows, withRoot, withTests } from '../../interactions/impact-view'
import { useInteractionsStore } from '../../stores/interactions'
import ImpactDiagram from './ImpactDiagram.vue'
import ManyField from './ManyField.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const t = useMessages()
const words = computed(() => t.value.interactions.impact)
const store = useInteractionsStore()
const disabled = computed(() => props.locked || props.item.state !== 'pending')
const leaf = computed(() => impactLeafOf(props.item.compose ?? []))
const draft = computed(() => draftOf(props.item.values))
const rows = computed(() => (leaf.value ? impactRows(leaf.value, draft.value.rootId, words.value) : []))
/** Die Prüfbereiche als Mehrfachauswahl: nur erreichbare Elemente, je mit Statuswort. */
const tests = computed<ComposeLeaf & { kind: 'many' }>(() => ({
  kind: 'many',
  id: IMPACT_FIELDS.tests,
  label: words.value.tests,
  options: rows.value
    .filter((row) => row.reached)
    .map((row) => ({ id: row.id, label: row.label, description: row.status }))
}))
const rootField = useId()

function pickRoot(rootId: string): void {
  if (disabled.value || !leaf.value || rootId === draft.value.rootId) return
  void store.select(props.item, { values: withRoot(leaf.value, props.item.values, rootId) })
}

function pickTests(testIds: string[]): void {
  const rootId = draft.value.rootId
  if (!disabled.value && rootId !== undefined) void store.select(props.item, { values: withTests(rootId, testIds) })
}

const chosen = (event: Event): string => (event.target instanceof HTMLSelectElement ? event.target.value : '')
</script>

<template>
  <div v-if="leaf" class="impact-block" data-test="block-impact">
    <p class="root">
      <label :for="rootField">{{ words.root }}</label>
      <select
        :id="rootField"
        data-test="impact-root"
        :value="draft.rootId ?? ''"
        :disabled="disabled"
        @change="pickRoot(chosen($event))"
      >
        <option value="" disabled>{{ t.interactions.compose.unset }}</option>
        <option v-for="node in leaf.nodes" :key="node.id" :value="node.id">{{ node.label }}</option>
      </select>
    </p>
    <ImpactDiagram :leaf="leaf" :root-id="draft.rootId" :disabled="disabled" @root="pickRoot" />
    <ManyField
      v-if="draft.rootId !== undefined"
      data-test="impact-tests"
      :leaf="tests"
      :label="words.tests"
      :value="draft.testIds"
      :disabled="disabled"
      @pick="pickTests"
    />
  </div>
</template>

<style scoped>
.impact-block {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.root {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  margin: 0;
  min-width: 0;
}

select {
  max-width: 100%;
}
</style>
