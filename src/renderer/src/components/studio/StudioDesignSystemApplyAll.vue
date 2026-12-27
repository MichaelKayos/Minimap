<script setup lang="ts">
/**
 * Der Kopf von „Prototypen (n)“ (design-systems/09, D18, D27, wie im
 * Clickdummy): „Auf alle übernehmen (n)“, n zählt nur geänderte Prototypen
 * mit Session; danach die Ergebniszeile („2 gesendet · 1 wartet · 1 ohne
 * Session“). Solange die Vorschau offen ist, steht sie an seiner Stelle.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useStudioDesignSystemApplyStore } from '../../stores/studio-design-system-apply'
import { useStudioDesignSystemTabStore } from '../../stores/studio-design-system-tab'
import StudioDesignSystemApplyPreview from './StudioDesignSystemApplyPreview.vue'

const tab = useStudioDesignSystemTabStore()
const apply = useStudioDesignSystemApplyStore()
const t = useMessages()
const words = computed(() => t.value.studio.designSystems.apply)
const result = computed(() => (apply.result?.system === tab.system?.id ? apply.result : undefined))
const line = computed(() => {
  const shown = result.value
  return shown ? words.value.result(shown.sent, shown.waiting, shown.skipped, shown.failed) : ''
})

function openAll(): void {
  if (tab.system) apply.openPreview(tab.system.id, apply.applyAll)
}
</script>

<template>
  <StudioDesignSystemApplyPreview v-if="apply.preview" />
  <div v-else class="apply-row">
    <button type="button" class="button" :disabled="!apply.applyAll.length" data-apply-all @click="openAll">
      {{ words.applyAll(apply.applyAll.length) }}
    </button>
    <p v-if="line" class="result" role="status" data-apply-result>{{ line }}</p>
  </div>
</template>

<style scoped>
.apply-row {
  display: grid;
  gap: 6px;
  padding: 8px;
}

.result {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  text-align: center;
}
</style>
