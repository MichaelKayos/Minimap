<script setup lang="ts">
/**
 * Der Baustein `compose` im App-Rahmen (agent-driven-interactions/11, Q61, Q89): der Compose-Baum mit Blättern
 * (Auswahl, Ranking, Slider), Schrittknoten und Datenknoten (Ticket 37). Jede Eingabe ist nur lokale Auswahl je
 * Blatt; gesendet wird über die Aktionen des Rahmens, erst wenn alle Pflichtblätter einen Wert haben. Ein Datenknoten
 * trägt keinen Wert, nur sein ausdrücklicher Kommentar geht an den Agenten. Nur Minimap-Tokens.
 */
import type { FrameItem } from '../../../../shared/interactions/frame'
import ComposeData from './ComposeData.vue'
import ComposeLeaf from './ComposeLeaf.vue'
import ComposeSteps from './ComposeSteps.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage; Schritte wechseln trotzdem. */
defineProps<{ item: FrameItem; locked?: boolean }>()
</script>

<template>
  <div class="compose-block" data-test="block-compose">
    <template v-for="node in item.compose ?? []" :key="node.id">
      <ComposeSteps
        v-if="node.kind === 'steps'"
        :item="item"
        :node="node"
        :disabled="locked || item.state !== 'pending'"
      />
      <ComposeData
        v-else-if="node.kind === 'data'"
        :item="item"
        :node="node"
        :disabled="locked || item.state !== 'pending'"
      />
      <ComposeLeaf v-else :item="item" :leaf="node" :disabled="locked || item.state !== 'pending'" />
    </template>
  </div>
</template>

<style scoped>
.compose-block {
  display: grid;
  gap: 16px;
  min-width: 0;
}
</style>
