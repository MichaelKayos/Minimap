<script setup lang="ts">
/**
 * Anheften, als Werkzeug speichern und als Vorlage speichern im Kopf einer Frage (agent-driven-interactions/23; Q41,
 * Q59, Q69; Clickdummy „Weitere Aktionen“ mit „Anheften“ und „Anheften lösen“). Angeheftet steht die Frage oben in
 * der Liste, auch geschlossen. Werkzeug und Vorlage nur bei Bausteinen im App-Rahmen: Über der Fläche eines Gastes
 * liegt kein Dialog der App, und eine Custom-Seite lässt sich nicht sicher bereinigen.
 */
import { computed, ref } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { suitsAsTool } from '../../../../shared/interactions/tool-functions'
import { useMessages } from '../../composables/use-i18n'
import { useInteractionPinsStore } from '../../stores/interaction-pins'
import TemplateSaveDialog from './TemplateSaveDialog.vue'

const props = defineProps<{ item: FrameItem }>()

const t = useMessages()
const words = computed(() => t.value.interactions.library)
const pins = useInteractionPinsStore()
const kind = computed(() => pins.kinds[props.item.interactionId])
const busy = computed(() => pins.saving !== undefined)
const saving = ref(false)
</script>

<template>
  <div class="pin-actions control-row">
    <span v-if="kind === 'tool'" class="tool-word" data-test="tool-word">{{ words.tool }}</span>
    <button
      type="button"
      class="button quiet"
      :aria-pressed="kind !== undefined"
      :disabled="busy"
      data-test="pin"
      @click="pins.set(item.interactionId, kind ? undefined : 'favorite')"
    >
      {{ kind ? words.unpin : words.pin }}
    </button>
    <button
      v-if="suitsAsTool(item) && kind !== 'tool'"
      type="button"
      class="button quiet"
      :disabled="busy"
      data-test="save-tool"
      @click="pins.set(item.interactionId, 'tool')"
    >
      {{ words.saveTool }}
    </button>
    <button
      v-if="item.block"
      type="button"
      class="button quiet"
      aria-haspopup="dialog"
      data-test="save-template"
      @click="saving = true"
    >
      {{ words.saveTemplate }}
    </button>
    <span v-if="pins.failed === item.interactionId" class="problem" role="alert" data-test="pin-failed">
      {{ words.notSaved }}
    </span>
    <TemplateSaveDialog v-if="saving" :item="item" @close="saving = false" />
  </div>
</template>

<style scoped>
.tool-word {
  font-size: var(--text-s);
  color: var(--muted);
}
</style>
