<script setup lang="ts">
/**
 * Antworten zur erneuten Prüfung (agent-driven-interactions/17): Eine neue Fassung trug Werte des Entwurfs weiter, deren
 * Abschnitt, Quelle oder Empfehlung sich änderte. Das steht als Wort mit Zahl da; „Geprüft“ bestätigt sie, ein neuer
 * Wert im Blatt ebenso. Bis dahin sendet die Hauptaktion nicht.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { useInteractionsStore } from '../../stores/interactions'
import InteractionFrameOptions from './InteractionFrameOptions.vue'

const props = defineProps<{ item: FrameItem; disabled?: boolean }>()

const t = useMessages()
const store = useInteractionsStore()
const count = computed(() => (props.item.state === 'pending' ? (props.item.recheck?.length ?? 0) : 0))
</script>

<template>
  <!-- Die Optionen einer Seite, deren Antwort der Rahmen wählt (Ticket 20), stehen in derselben Zeile des Fußes. -->
  <InteractionFrameOptions :item="item" :disabled="disabled" />
  <div v-if="count > 0" class="recheck" data-test="recheck">
    <span class="recheck-word" role="status">{{ t.interactions.versions.recheck(count) }}</span>
    <button
      type="button"
      class="button"
      :disabled="disabled"
      data-test="recheck-reviewed"
      @click="store.select(item, { reviewed: true })"
    >
      {{ t.interactions.versions.reviewed }}
    </button>
  </div>
</template>

<style scoped>
.recheck {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
}

.recheck-word {
  font-weight: 600;
}
</style>
