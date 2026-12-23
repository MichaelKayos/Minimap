<script setup lang="ts">
/**
 * Das Blatt „Vergleich“ im Compose-Baum (agent-driven-interactions/36, Q14, Q55): zwei Fassungen zum Wählen und
 * darunter ihre Fläche. Die Wahl ist eine Auswahl wie jede andere (`ChoiceField`) und hängt an keiner Ansicht: Sie
 * bleibt, wenn eine Seite ausgeblendet, die Ausrichtung gewechselt oder das Vollbild geöffnet wird. Das Vollbild ist
 * ein eigener modaler Dialog mit derselben Bedienung und demselben Zustand; Esc oder „Vollbild“ schließt ihn, und der
 * Fokus kehrt zum Knopf zurück, der ihn geöffnet hat. Esc endet am Dialog: Es schließt nur das Vollbild, nicht
 * auch noch die Fokusansicht der Entscheidungen darunter.
 */
import { computed, ref, useId } from 'vue'
import type { ComposeLeaf } from '../../../../shared/interactions/quick/compose-tree'
import { initialCompare } from '../../interactions/compare-view'
import ModalDialog from '../ui/ModalDialog.vue'
import ChoiceField from './ChoiceField.vue'
import CompareStage from './CompareStage.vue'

const props = defineProps<{ leaf: ComposeLeaf & { kind: 'compare' }; value?: string | undefined; disabled?: boolean }>()
const emit = defineEmits<{ pick: [versionId: string] }>()

const state = ref(initialCompare())
const fullscreen = ref(false)
const title = useId()
const options = computed(() => props.leaf.versions.map(({ id, label }) => ({ id, label })))
</script>

<template>
  <div class="compare-field" data-test="leaf-compare">
    <ChoiceField
      :legend="leaf.label"
      :options="options"
      :value="value"
      :recommended-id="leaf.recommendedId"
      :optional="leaf.optional"
      :disabled="disabled"
      @pick="emit('pick', $event)"
    />
    <CompareStage v-model:state="state" :leaf="leaf" @fullscreen="fullscreen = true" />
    <ModalDialog
      v-if="fullscreen"
      class="modal-dialog compare-fullscreen"
      :aria-labelledby="title"
      return-focus
      data-test="compare-fullscreen-dialog"
      @close="fullscreen = false"
      @keydown.esc.stop
    >
      <h1 :id="title" class="visually-hidden" dir="auto">{{ leaf.label }}</h1>
      <ChoiceField
        :legend="leaf.label"
        :options="options"
        :value="value"
        :recommended-id="leaf.recommendedId"
        :optional="leaf.optional"
        :disabled="disabled"
        @pick="emit('pick', $event)"
      />
      <CompareStage v-model:state="state" :leaf="leaf" fullscreen @fullscreen="fullscreen = false" />
    </ModalDialog>
  </div>
</template>

<style scoped>
.compare-field {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.compare-fullscreen[open] {
  display: grid;
  align-content: start;
  gap: 12px;
  width: 100vw;
  height: 100vh;
  max-width: 100vw;
  max-height: 100vh;
  padding: 16px 20px;
  border: none;
  border-radius: 0;
}
</style>
