<script setup lang="ts">
/**
 * Die Sammelwahl der Fragerunde (agent-driven-interactions/15), aus `GrillingOverview` gelöst: „Empfehlungen
 * übernehmen“, oder, solange die Rückfrage steht, die Zahl der ersetzten Antworten mit „Abbrechen“ und „Ersetzen“.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'

/** `replacing`: die Zahl der Antworten, die die Sammelwahl ersetzen würde, solange die Rückfrage steht. */
defineProps<{ replacing: number | undefined; disabled?: boolean }>()
const emit = defineEmits<{ cancel: []; take: [] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.grilling)
</script>

<template>
  <div class="bulk">
    <template v-if="replacing !== undefined">
      <span role="alert" data-test="grilling-replaces">{{ words.replaces(replacing) }}</span>
      <button type="button" class="button quiet" @click="emit('cancel')">{{ words.cancel }}</button>
      <button type="button" class="button" :disabled="disabled" data-test="grilling-replace" @click="emit('take')">
        {{ words.replace }}
      </button>
    </template>
    <button
      v-else
      type="button"
      class="button quiet"
      :disabled="disabled"
      data-test="grilling-recommended"
      @click="emit('take')"
    >
      {{ words.takeRecommended }}
    </button>
  </div>
</template>

<style scoped>
.bulk {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
</style>
