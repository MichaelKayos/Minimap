<script setup lang="ts">
/**
 * Die Leiste unten im Popup: Abbrechen und „Hinein“ oder die
 * vier Seiten, darüber nur, wenn nichts zu öffnen ist, ein Hinweis. Von Anfang an da, damit das
 * Popup nicht springt (F20); mit sichtbarem Abbrechen (F23). Die Wahl zeigt die gedrückte Karte.
 */
import { computed } from 'vue'
import type { Edge } from '../../frame/layout'
import { useMessages } from '../../composables/use-i18n'

defineProps<{
  notice: string
  nothingToChoose: boolean
  cannotChoose: boolean
  into: boolean
  sides: readonly { edge: Edge; key: string; arrow: string; word: string; name: string }[]
}>()
const emit = defineEmits<{ dismiss: []; into: []; choose: [edge: Edge] }>()

const t = useMessages()
const words = computed(() => t.value.environment.picker)
</script>

<template>
  <div class="placement">
    <p v-if="notice" class="selection">{{ notice }}</p>
    <button type="button" class="button quiet cancel" @click="emit('dismiss')">
      {{ nothingToChoose ? words.close : words.cancel }} <kbd>Esc</kbd>
    </button>
    <template v-if="!nothingToChoose">
      <button v-if="into" type="button" class="button primary" :disabled="cannotChoose" @click="emit('into')">
        {{ words.openInto }}
      </button>
      <div v-else class="sides" role="group" :aria-label="words.sides">
        <button
          v-for="side in sides"
          :key="side.edge"
          type="button"
          class="button"
          :data-edge="side.edge"
          :aria-label="side.name"
          :aria-keyshortcuts="side.key"
          :disabled="cannotChoose"
          @click="emit('choose', side.edge)"
        >
          {{ side.word }} <kbd aria-hidden="true">{{ side.arrow }}</kbd>
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped src="./session-picker.css"></style>
