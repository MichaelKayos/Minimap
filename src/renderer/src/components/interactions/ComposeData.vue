<script setup lang="ts">
/**
 * Der Datenknoten im Compose-Baum (agent-driven-interactions/37, Q14, E3): Diagramm, zugängliche Tabelle und Beleg
 * über denselben lokalen Datensatz, mit derselben Datensicht wie der Datenblock im nativen Chat (N49). Wählen,
 * Sortieren, Blättern und Fokus bleiben Ansicht; nichts geht an den Hauptprozess. Am Beleg stehen statt der
 * Übernahme in den Composer „Stelle öffnen“ und der ausdrückliche Kommentar (`ComposeDataActions.vue`).
 */
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { ComposeDataNode } from '../../../../shared/interactions/quick/compose-data'
import NativeBlockData from '../sessions/NativeBlockData.vue'
import ComposeDataActions from './ComposeDataActions.vue'

defineProps<{ item: FrameItem; node: ComposeDataNode; disabled?: boolean }>()
</script>

<template>
  <section class="compose-data" data-test="node-data" :aria-label="node.title">
    <NativeBlockData :block="node">
      <template #actions="{ row }">
        <ComposeDataActions :item="item" :node="node" :row-id="row.rowId" :disabled="disabled" />
      </template>
    </NativeBlockData>
  </section>
</template>

<style scoped>
.compose-data {
  display: grid;
  gap: 8px;
  min-width: 0;
}
</style>
