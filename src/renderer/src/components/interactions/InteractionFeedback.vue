<script setup lang="ts">
/**
 * Rückmeldung zur gezeigten Frage unter dem App-Rahmen (agent-driven-interactions/18): Markieren, Live-Übertragung,
 * die Liste der Markierungen und die Kommunikationsleiste. Alles liegt neben der Fläche der Seite, nie darüber; eine
 * Stelle auf einer Custom-Seite wählt der Nutzer auf ihrem eingefrorenen Bild (`InteractionMarkPage`). „Rückfrage“ an
 * einer Markierung setzt die Fundstelle in die Leiste.
 */
import { computed, ref, watch } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { useInteractionFeedbackStore } from '../../stores/interaction-feedback'
import InteractionBar from './InteractionBar.vue'
import InteractionLive from './InteractionLive.vue'
import InteractionMarkForm from './InteractionMarkForm.vue'
import InteractionMarkers from './InteractionMarkers.vue'

const props = defineProps<{ item: FrameItem }>()

const t = useMessages()
const words = computed(() => t.value.interactions.feedback)
const feedback = useInteractionFeedbackStore()
const marking = ref(false)
/** Markieren geht, solange die Frage Rückmeldungen annimmt: offen oder als Information veröffentlicht. */
const markable = computed(() => props.item.state === 'pending' || props.item.state === 'published')

watch(markable, (can) => !can && (marking.value = false))
</script>

<template>
  <section class="feedback" :aria-label="words.markers" data-test="feedback">
    <div class="tools">
      <button
        v-if="markable"
        type="button"
        class="button quiet small"
        :aria-expanded="marking"
        data-test="mark"
        @click="marking = !marking"
      >
        {{ words.mark }}
      </button>
      <InteractionLive :item="item" />
    </div>
    <InteractionMarkForm v-if="marking && markable" :item="item" @done="marking = false" />
    <InteractionMarkers :item="item" @ask="(place) => feedback.placeBar(item, place)" />
    <InteractionBar :item="item" />
  </section>
</template>

<style scoped>
.feedback {
  display: grid;
  gap: 10px;
  min-width: 0;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}

.tools {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 8px 14px;
}
</style>
