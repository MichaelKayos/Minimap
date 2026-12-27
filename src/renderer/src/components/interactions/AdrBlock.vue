<script setup lang="ts">
/**
 * Der Baustein `adr` im App-Rahmen (agent-driven-interactions/53, Q89): der Modellstand, auf den sich die
 * Entscheidung stützt, als Wort, darunter die Varianten mit ihrem Nachteil, Begründung und Wiedervorlage als flacher
 * Compose-Baum. Nach dem Senden steht die Übernahme in die ADR-Datei des Inhalts bereit: erst „Übernahme prüfen“
 * zeigt den Diff, erst „Übernehmen“ schreibt (Ticket 38). Ohne Datei bleibt die Antwort der einzige Rückweg.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { modelWord } from '../../interactions/adr-view'
import ComposeBlock from './ComposeBlock.vue'
import GrillingAdoption from './GrillingAdoption.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const t = useMessages()
const model = computed(() => modelWord(props.item, t.value.interactions.adr))
const document = computed(() => (props.item.sent?.kind === 'answer' ? props.item.adr?.document : undefined))
</script>

<template>
  <div class="adr" data-test="block-adr">
    <p class="model" data-test="adr-model">{{ model }}</p>
    <ComposeBlock :item="item" :locked="locked" />
    <GrillingAdoption v-if="document" :item="item" kind="adr" :path="document.path" />
  </div>
</template>

<style scoped>
.adr {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.model {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
