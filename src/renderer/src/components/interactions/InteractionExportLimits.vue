<script setup lang="ts">
/**
 * Vor dem Export (agent-driven-interactions/24; sicherheit.md „Vor aktivem Fremdcode warnen“): die Kennzeichnung
 * aktiven Inhalts einer Custom-Seite und die Grenzen ohne App, je als Wort.
 */
import type { ExportPreview } from '../../../../shared/interactions/export/document'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ preview: ExportPreview }>()

const t = useMessages()
</script>

<template>
  <p v-if="preview.active" class="active" data-test="export-active">
    <strong>{{ t.interactionExport.active }}</strong> · {{ t.interactionExport.activeWithheld }}
  </p>
  <div class="limits-group">
    <h2 class="label">{{ t.interactionExport.limitsLabel }}</h2>
    <ul class="limits" data-test="export-limits">
      <li v-for="limit in preview.limits" :key="limit">{{ t.interactionExport.limits[limit] }}</li>
    </ul>
  </div>
</template>

<style scoped>
.limits-group {
  margin: 0 0 12px;
}

.label {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: normal;
}

.limits {
  margin: 0;
  padding-left: 18px;
}

.active {
  margin: 0 0 12px;
}
</style>
