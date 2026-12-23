<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { clock, cueQuote, type MediaBlock, type MediaCue } from '../../sessions/native-media-view'

/** Die Zeitmarken einer Aufnahme oder eines Transkripts; jede geht als Bezug in den Composer. */
const props = defineProps<{ block: MediaBlock; cues: readonly MediaCue[] }>()
const emit = defineEmits<{ quote: [text: string] }>()

/** So viele Zeitmarken zeigt die Liste auf einmal; jeder Schritt zeigt so viele weitere. */
const PAGE = 50
const messages = useMessages()
const t = computed(() => messages.value.nativeChat.blocks.media)
const limit = ref(PAGE)
const shown = computed(() => props.cues.slice(0, limit.value))
</script>
<template>
  <ol class="cues" :aria-label="t.cues">
    <li v-for="(cue, index) in shown" :key="index">
      <button
        class="button quiet small"
        type="button"
        :aria-label="t.cueReference(clock(cue.startMs))"
        @click="emit('quote', cueQuote(block, cue, t))"
      >
        {{ clock(cue.startMs) }}
      </button>
      <p dir="auto" data-find-text><strong v-if="cue.speaker">{{ cue.speaker }}: </strong>{{ cue.text }}</p>
    </li>
  </ol>
  <button v-if="shown.length < cues.length" class="button quiet small more" type="button" @click="limit += PAGE">
    {{ t.moreCues }}
  </button>
</template>
<style scoped>
.cues {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.cues li {
  display: flex;
  gap: 8px;
  align-items: baseline;
}
.cues button {
  font-variant-numeric: tabular-nums;
}
.cues p {
  margin: 0;
  min-width: 0;
}
.more {
  justify-self: start;
}
</style>
