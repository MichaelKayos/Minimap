<script setup lang="ts">
/** Ein Feld des Verbindens (azure-devops/02): Beschriftung mit Herkunft, solange der Vorschlag darin steht, und Fehler. */
import { useId } from 'vue'
import { useAzureMessages } from '../../composables/use-azure-messages'

defineProps<{ label: string; suggested?: string | undefined; error?: string | undefined }>()
const value = defineModel<string>({ required: true })
const t = useAzureMessages()
const id = useId()
</script>

<template>
  <div class="field">
    <!-- Herkunft und Fehler stehen außerhalb des `label`: Sie gehören nicht zum Namen des Felds. -->
    <div class="caption">
      <label :for="id">{{ label }}</label
      ><small v-if="suggested && value === suggested"> · {{ t.azureDevOps.fromOrigin }}</small>
    </div>
    <input
      :id="id"
      v-model="value"
      autocomplete="off"
      spellcheck="false"
      :aria-invalid="!!error"
      :aria-describedby="error ? `${id}-error` : undefined"
    />
    <span :id="`${id}-error`" class="error" role="alert">{{ error }}</span>
  </div>
</template>

<style scoped>
.error:empty {
  display: none;
}
</style>
