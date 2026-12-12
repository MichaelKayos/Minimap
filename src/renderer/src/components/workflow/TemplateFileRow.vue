<script setup lang="ts">
/**
 * Unten im Editor des Reiters „Vorlagen“: die Datei der Vorlage und, wenn es
 * sie gibt, „Löschen“ mit Rückfrage. Ob gerade gefragt wird, hält der Reiter.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'

defineProps<{
  path: string
  /** Es gibt die Datei schon (nicht neu, keine Vorgabe): Sie lässt sich löschen. */
  removable: boolean
  /** Der Name in der Rückfrage. */
  name: string
  confirming: boolean
  busy: boolean
}>()
const emit = defineEmits<{ confirm: [confirming: boolean]; remove: [] }>()

const t = useMessages()
const words = computed(() => t.value.workflow.templates.manage)
</script>

<template>
  <div class="file-row">
    <span class="file">
      <span class="caption">{{ words.file }}</span>
      <code class="path">{{ path }}</code>
    </span>
    <template v-if="removable">
      <span v-if="confirming" class="remove-confirm" role="alert">
        <span>{{ words.removeQuestion(name) }}</span>
        <button type="button" class="button quiet" :disabled="busy" @click="emit('confirm', false)">
          {{ words.keep }}
        </button>
        <button type="button" class="button danger" :disabled="busy" @click="emit('remove')">
          {{ words.removeConfirm }}
        </button>
      </span>
      <button v-else type="button" class="button" :disabled="busy" @click="emit('confirm', true)">
        {{ words.remove }}
      </button>
    </template>
  </div>
</template>

<style scoped>
.file-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}

.file {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.remove-confirm {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: var(--text-s);
}
</style>
